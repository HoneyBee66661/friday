use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_shell::ShellExt;

// ─── Data Structures ──────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    #[serde(rename = "type")]
    pub file_type: String, // "file" | "dir" | "symlink"
    pub size: u64,
    pub modified: String, // ISO 8601
    pub is_hidden: bool,
    pub extension: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemInfo {
    pub os: String,
    pub os_version: String,
    pub arch: String,
    pub hostname: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveInfo {
    pub letter: String,
    pub label: String,
    pub total_gb: f64,
    pub free_gb: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TerminalOutputPayload {
    pub session_id: u32,
    pub data: String,
    pub event_type: String, // "stdout" | "stderr" | "exit" | "error"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TerminalSpawnedPayload {
    pub session_id: u32,
}

// ─── Terminal State ──────────────────────────────────────────────────────────

struct TerminalChild {
    child: Mutex<tauri_plugin_shell::process::CommandChild>,
    #[allow(dead_code)]
    shell: String,
}

struct TerminalState {
    sessions: Mutex<HashMap<u32, TerminalChild>>,
    next_id: AtomicU32,
}

impl TerminalState {
    fn new() -> Self {
        Self {
            sessions: Mutex::new(HashMap::new()),
            next_id: AtomicU32::new(1),
        }
    }

    fn alloc_id(&self) -> u32 {
        self.next_id.fetch_add(1, Ordering::SeqCst)
    }
}

// ─── Helper Functions ────────────────────────────────────────────────────────

fn is_hidden(name: &str) -> bool {
    name.starts_with('.') || name.starts_with("$")
}

fn get_extension(name: &str) -> String {
    Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default()
}

fn bytes_to_gb(bytes: u64) -> f64 {
    bytes as f64 / 1_073_741_824.0
}

fn format_timestamp(secs: i64, nsecs: u32) -> String {
    let days = secs / 86400;
    let time_secs = secs % 86400;
    let hours = time_secs / 3600;
    let minutes = (time_secs % 3600) / 60;
    let seconds = time_secs % 60;

    let mut y = 1970i64;
    let mut remaining = days;

    loop {
        let days_in_year = if is_leap_year(y) { 366 } else { 365 };
        if remaining < days_in_year {
            break;
        }
        remaining -= days_in_year;
        y += 1;
    }

    let month_days = if is_leap_year(y) {
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    } else {
        [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    };

    let mut m = 0usize;
    for (i, &md) in month_days.iter().enumerate() {
        if remaining < md {
            m = i;
            break;
        }
        remaining -= md;
    }

    let d = remaining + 1;
    let nanos = nsecs;

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:09}Z",
        y,
        m + 1,
        d,
        hours,
        minutes,
        seconds,
        nanos
    )
}

fn is_leap_year(y: i64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}

fn metadata_to_file_entry(path: &Path, name: &str) -> Result<FileEntry, String> {
    let metadata = fs::metadata(path).map_err(|e| format!("Failed to read metadata: {e}"))?;

    let file_type = if metadata.is_dir() {
        "dir".to_string()
    } else if metadata.file_type().is_symlink() {
        "symlink".to_string()
    } else {
        "file".to_string()
    };

    let modified = metadata
        .modified()
        .ok()
        .and_then(|t| {
            let duration = t.duration_since(std::time::UNIX_EPOCH).ok()?;
            let secs = duration.as_secs() as i64;
            let nsecs = duration.subsec_nanos();
            Some(format_timestamp(secs, nsecs))
        })
        .unwrap_or_default();

    Ok(FileEntry {
        name: name.to_string(),
        path: path.to_string_lossy().to_string(),
        file_type,
        size: metadata.len(),
        modified,
        is_hidden: is_hidden(name),
        extension: get_extension(name),
    })
}

/// Get filesystem total and free space using fs2 crate (cross-platform)
fn get_fs_space(path: &str) -> (u64, u64) {
    match fs2::statvfs(path) {
        Ok(stat) => (stat.total_space(), stat.free_space()),
        Err(_) => (0, 0),
    }
}

// ─── Drive Detection ─────────────────────────────────────────────────────────

#[cfg(target_os = "linux")]
fn get_linux_drives() -> Vec<DriveInfo> {
    let mut drives = Vec::new();
    let mut seen = std::collections::HashSet::new();

    if let Ok(content) = fs::read_to_string("/proc/self/mounts") {
        for line in content.lines() {
            let parts: Vec<&str> = line.split_whitespace().collect();
            if parts.len() < 3 {
                continue;
            }
            let _device = parts[0];
            let mount_point = parts[1];
            let fstype = parts[2];

            // Skip pseudo / virtual filesystems
            if fstype.starts_with("proc")
                || fstype.starts_with("sys")
                || fstype.starts_with("devpts")
                || fstype.starts_with("devtmpfs")
                || fstype.starts_with("tmpfs")
                || fstype.starts_with("cgroup")
                || fstype.starts_with("overlay")
                || fstype.starts_with("autofs")
                || fstype.starts_with("pstore")
                || fstype.starts_with("securityfs")
                || fstype.starts_with("debugfs")
                || fstype.starts_with("hugetlbfs")
                || fstype.starts_with("mqueue")
                || fstype.starts_with("configfs")
                || fstype.starts_with("efivarfs")
                || fstype.starts_with("bpf")
                || fstype.starts_with("fuse.gvfsd")
                || fstype.starts_with("fuseblk")
                || fstype.starts_with("squashfs")
                || mount_point.starts_with("/sys")
                || mount_point.starts_with("/proc")
                || mount_point.starts_with("/dev")
                || mount_point.starts_with("/run")
                || mount_point.starts_with("/var/lib/docker")
                || mount_point.starts_with("/var/lib/lxc")
            {
                continue;
            }

            if seen.contains(mount_point) {
                continue;
            }
            seen.insert(mount_point.to_string());

            let (total, free) = get_fs_space(mount_point);
            let label = Path::new(mount_point)
                .file_name()
                .map(|n| {
                    let s = n.to_string_lossy().to_string();
                    if s.is_empty() { "Root".to_string() } else { s }
                })
                .unwrap_or_else(|| "Root".to_string());

            drives.push(DriveInfo {
                letter: mount_point.to_string(),
                label,
                total_gb: bytes_to_gb(total),
                free_gb: bytes_to_gb(free),
            });
        }
    }

    if !seen.contains("/") {
        let (total, free) = get_fs_space("/");
        drives.push(DriveInfo {
            letter: "/".to_string(),
            label: "Root".to_string(),
            total_gb: bytes_to_gb(total),
            free_gb: bytes_to_gb(free),
        });
    }

    drives
}

#[cfg(target_os = "windows")]
fn get_windows_drives() -> Vec<DriveInfo> {
    let mut drives = Vec::new();
    for letter in 'A'..='Z' {
        let path = format!("{letter}:\\");
        if Path::new(&path).exists() {
            let (total, free) = get_fs_space(&path);
            drives.push(DriveInfo {
                letter: format!("{letter}:"),
                label: format!("{letter}:\\"),
                total_gb: bytes_to_gb(total),
                free_gb: bytes_to_gb(free),
            });
        }
    }
    drives
}

// ─── File System Commands ────────────────────────────────────────────────────

#[tauri::command]
fn ls(path: String) -> Result<Vec<FileEntry>, String> {
    let dir = Path::new(&path);
    if !dir.is_dir() {
        return Err(format!("Not a directory: {path}"));
    }

    let mut entries = Vec::new();
    let read_dir = fs::read_dir(dir).map_err(|e| format!("Failed to read directory: {e}"))?;

    for entry in read_dir {
        let entry = entry.map_err(|e| format!("Failed to read entry: {e}"))?;
        let name = entry.file_name().to_string_lossy().to_string();
        let entry_path = entry.path();

        match metadata_to_file_entry(&entry_path, &name) {
            Ok(file_entry) => entries.push(file_entry),
            Err(e) => eprintln!("Warning: skipping {name}: {e}"),
        }
    }

    // Sort: directories first, then alphabetically (case-insensitive)
    entries.sort_by(|a, b| {
        let a_is_dir = a.file_type == "dir";
        let b_is_dir = b.file_type == "dir";
        if a_is_dir != b_is_dir {
            return b_is_dir.cmp(&a_is_dir);
        }
        a.name.to_lowercase().cmp(&b.name.to_lowercase())
    });

    Ok(entries)
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    let file_path = Path::new(&path);
    if !file_path.is_file() {
        return Err(format!("Not a file: {path}"));
    }
    fs::read_to_string(file_path).map_err(|e| format!("Failed to read file: {e}"))
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    let file_path = Path::new(&path);

    // Create parent directories if needed
    if let Some(parent) = file_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directories: {e}"))?;
        }
    }

    let mut file = fs::File::create(file_path)
        .map_err(|e| format!("Failed to create file: {e}"))?;
    file.write_all(content.as_bytes())
        .map_err(|e| format!("Failed to write file: {e}"))?;

    Ok(())
}

fn copy_dir_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    fs::create_dir_all(dest)
        .map_err(|e| format!("Failed to create directory {}: {e}", dest.display()))?;

    for entry in fs::read_dir(src)
        .map_err(|e| format!("Failed to read directory {}: {e}", src.display()))?
    {
        let entry = entry.map_err(|e| format!("Failed to read entry: {e}"))?;
        let entry_type = entry.file_type().map_err(|e| format!("Failed to get file type: {e}"))?;
        let dest_entry = dest.join(entry.file_name());

        if entry_type.is_dir() {
            copy_dir_recursive(&entry.path(), &dest_entry)?;
        } else {
            fs::copy(&entry.path(), &dest_entry)
                .map_err(|e| format!("Failed to copy {}: {e}", entry.path().display()))?;
        }
    }

    Ok(())
}

#[tauri::command]
fn copy_items(sources: Vec<String>, dest: String) -> Result<(), String> {
    let dest_path = Path::new(&dest);

    for src in &sources {
        let src_path = Path::new(src);
        if !src_path.exists() {
            return Err(format!("Source does not exist: {src}"));
        }

        let dest_file = if sources.len() == 1 {
            if dest_path.is_dir() {
                dest_path.join(
                    src_path
                        .file_name()
                        .ok_or_else(|| format!("Invalid source path: {src}"))?,
                )
            } else {
                dest_path.to_path_buf()
            }
        } else {
            if !dest_path.is_dir() {
                return Err("Destination must be a directory when copying multiple items".to_string());
            }
            dest_path.join(
                src_path
                    .file_name()
                    .ok_or_else(|| format!("Invalid source path: {src}"))?,
            )
        };

        if src_path.is_dir() {
            copy_dir_recursive(src_path, &dest_file)?;
        } else {
            fs::copy(src_path, &dest_file)
                .map_err(|e| format!("Failed to copy {src}: {e}"))?;
        }
    }

    Ok(())
}

#[tauri::command]
fn move_items(sources: Vec<String>, dest: String) -> Result<(), String> {
    let dest_path = Path::new(&dest);

    for src in &sources {
        let src_path = Path::new(src);
        if !src_path.exists() {
            return Err(format!("Source does not exist: {src}"));
        }

        let dest_file = if sources.len() == 1 && !dest_path.is_dir() {
            dest_path.to_path_buf()
        } else {
            if !dest_path.is_dir() {
                return Err("Destination must be a directory when moving multiple items".to_string());
            }
            dest_path.join(
                src_path
                    .file_name()
                    .ok_or_else(|| format!("Invalid source path: {src}"))?,
            )
        };

        fs::rename(src_path, &dest_file).or_else(|_| {
            // Cross-device move: copy + delete
            if src_path.is_dir() {
                copy_dir_recursive(src_path, &dest_file)?;
                fs::remove_dir_all(src_path)
                    .map_err(|e| format!("Failed to remove source directory: {e}"))
            } else {
                fs::copy(src_path, &dest_file)
                    .map_err(|e| format!("Failed to copy {src}: {e}"))?;
                fs::remove_file(src_path)
                    .map_err(|e| format!("Failed to remove source file: {e}"))
            }
        })?;
    }

    Ok(())
}

#[tauri::command]
fn delete_items(paths: Vec<String>) -> Result<(), String> {
    for path_str in &paths {
        let path = Path::new(path_str);
        if !path.exists() {
            eprintln!("Warning: path does not exist: {path_str}");
            continue;
        }

        if path.is_dir() {
            fs::remove_dir_all(path)
                .map_err(|e| format!("Failed to delete directory {path_str}: {e}"))?;
        } else {
            fs::remove_file(path)
                .map_err(|e| format!("Failed to delete file {path_str}: {e}"))?;
        }
    }

    Ok(())
}

#[tauri::command]
fn create_dir(path: String) -> Result<(), String> {
    fs::create_dir_all(Path::new(&path))
        .map_err(|e| format!("Failed to create directory: {e}"))
}

#[tauri::command]
fn rename_item(old: String, new: String) -> Result<(), String> {
    fs::rename(Path::new(&old), Path::new(&new))
        .map_err(|e| format!("Failed to rename: {e}"))
}

// ─── System Commands ─────────────────────────────────────────────────────────

#[tauri::command]
fn get_system_info() -> Result<SystemInfo, String> {
    let os = std::env::consts::OS.to_string();
    let arch = std::env::consts::ARCH.to_string();
    let hostname = get_hostname();
    let os_version = get_os_version();

    Ok(SystemInfo {
        os,
        os_version,
        arch,
        hostname,
    })
}

fn get_hostname() -> String {
    if let Ok(mut content) = fs::read_to_string("/proc/sys/kernel/hostname") {
        content.truncate(content.trim_end().len());
        return content;
    }
    std::env::var("HOSTNAME")
        .or_else(|_| std::env::var("HOST"))
        .unwrap_or_else(|_| "unknown".to_string())
}

fn get_os_version() -> String {
    if let Ok(content) = fs::read_to_string("/etc/os-release") {
        for line in content.lines() {
            if let Some(val) = line.strip_prefix("PRETTY_NAME=") {
                return val.trim_matches('"').to_string();
            }
        }
    }
    if let Ok(content) = fs::read_to_string("/etc/lsb-release") {
        for line in content.lines() {
            if let Some(val) = line.strip_prefix("DISTRIB_DESCRIPTION=") {
                return val.trim_matches('"').to_string();
            }
        }
    }
    std::env::consts::OS.to_string()
}

#[tauri::command]
fn get_drives() -> Vec<DriveInfo> {
    #[cfg(target_os = "windows")]
    {
        get_windows_drives()
    }
    #[cfg(target_os = "linux")]
    {
        get_linux_drives()
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        Vec::new()
    }
}

// ─── Terminal Commands ───────────────────────────────────────────────────────

#[tauri::command]
fn spawn_terminal(
    app: AppHandle,
    state: State<'_, TerminalState>,
) -> Result<TerminalSpawnedPayload, String> {
    let session_id = state.alloc_id();

    #[cfg(target_os = "windows")]
    let (shell_cmd, shell_args): (&str, Vec<&str>) = {
        ("powershell.exe", vec!["-NoLogo", "-NoProfile"])
    };
    #[cfg(not(target_os = "windows"))]
    let (shell_cmd, shell_args): (&str, Vec<&str>) = {
        ("bash", vec!["--norc", "--noprofile"])
    };

    let shell = app.shell();
    let mut command = shell.command(shell_cmd);
    for arg in &shell_args {
        command = command.arg(arg);
    }

    let (mut rx, child) = command
        .spawn()
        .map_err(|e| format!("Failed to spawn terminal: {e}"))?;

    // Store child in state
    {
        let mut sessions = state
            .sessions
            .lock()
            .map_err(|e| format!("Failed to acquire state lock: {e}"))?;
        sessions.insert(
            session_id,
            TerminalChild {
                child: Mutex::new(child),
                shell: shell_cmd.to_string(),
            },
        );
    }

    // Spawn a task to read output events and emit them to frontend
    let app_clone = app.clone();
    let session_id_clone = session_id;
    tauri::async_runtime::spawn(async move {
        use tauri_plugin_shell::process::CommandEvent;
        loop {
            match rx.recv().await {
                Some(CommandEvent::Stdout(bytes)) => {
                    if let Ok(data) = String::from_utf8(bytes.to_vec()) {
                        let _ = app_clone.emit(
                            "terminal-output",
                            TerminalOutputPayload {
                                session_id: session_id_clone,
                                data,
                                event_type: "stdout".to_string(),
                            },
                        );
                    }
                }
                Some(CommandEvent::Stderr(bytes)) => {
                    if let Ok(data) = String::from_utf8(bytes.to_vec()) {
                        let _ = app_clone.emit(
                            "terminal-output",
                            TerminalOutputPayload {
                                session_id: session_id_clone,
                                data,
                                event_type: "stderr".to_string(),
                            },
                        );
                    }
                }
                Some(CommandEvent::Terminated(_payload)) => {
                    let _ = app_clone.emit(
                        "terminal-output",
                        TerminalOutputPayload {
                            session_id: session_id_clone,
                            data: String::new(),
                            event_type: "exit".to_string(),
                        },
                    );
                    break;
                }
                Some(CommandEvent::Error(err)) => {
                    let _ = app_clone.emit(
                        "terminal-output",
                        TerminalOutputPayload {
                            session_id: session_id_clone,
                            data: err.to_string(),
                            event_type: "error".to_string(),
                        },
                    );
                    break;
                }
                Some(_) => break,
                None => break,
            }
        }
    });

    Ok(TerminalSpawnedPayload { session_id })
}

#[tauri::command]
fn write_stdin(
    session_id: u32,
    data: String,
    state: State<'_, TerminalState>,
) -> Result<(), String> {
    let sessions = state
        .sessions
        .lock()
        .map_err(|e| format!("Failed to acquire state lock: {e}"))?;

    let child = sessions
        .get(&session_id)
        .ok_or_else(|| format!("Terminal session not found: {session_id}"))?;

    let mut child_lock = child
        .child
        .lock()
        .map_err(|e| format!("Failed to lock child: {e}"))?;

    child_lock
        .write(data.as_bytes())
        .map_err(|e| format!("Failed to write to terminal: {e}"))?;

    Ok(())
}

#[tauri::command]
fn kill_terminal(
    session_id: u32,
    state: State<'_, TerminalState>,
) -> Result<(), String> {
    let mut sessions = state
        .sessions
        .lock()
        .map_err(|e| format!("Failed to acquire state lock: {e}"))?;

    let child = sessions
        .remove(&session_id)
        .ok_or_else(|| format!("Terminal session not found: {session_id}"))?;

    let child_lock = child
        .child
        .into_inner()
        .map_err(|e| format!("Failed to acquire child lock: {e}"))?;

    child_lock
        .kill()
        .map_err(|e| format!("Failed to kill terminal: {e}"))?;

    Ok(())
}

#[tauri::command]
fn list_terminal_sessions(
    state: State<'_, TerminalState>,
) -> Result<Vec<u32>, String> {
    let sessions = state
        .sessions
        .lock()
        .map_err(|e| format!("Failed to acquire state lock: {e}"))?;

    Ok(sessions.keys().copied().collect())
}

// ─── App Entry Point ─────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(TerminalState::new())
        .invoke_handler(tauri::generate_handler![
            ls,
            read_file,
            write_file,
            copy_items,
            move_items,
            delete_items,
            create_dir,
            rename_item,
            get_system_info,
            get_drives,
            spawn_terminal,
            write_stdin,
            kill_terminal,
            list_terminal_sessions,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
