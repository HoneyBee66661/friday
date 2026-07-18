export interface FileEntry {
  name: string;
  path: string;
  type: "file" | "directory" | "symlink";
  size: number;
  modified: string;
  isHidden: boolean;
  extension: string;
}

export interface SystemInfo {
  os: string;
  os_version: string;
  arch: string;
  hostname: string;
}

export interface DriveInfo {
  letter: string;
  label: string;
  total_gb: number;
  free_gb: number;
}

export type ClipboardOperation = "copy" | "cut" | null;

export interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  targetPath: string | null;
  isDirectory: boolean;
}
