import React, { useCallback, useState } from "react";
import type { FileEntry } from "../types";

interface FileTreeProps {
  entries: FileEntry[];
  expandedDirs: Set<string>;
  onDirClick: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string, isDirectory: boolean) => void;
  depth: number;
}

const FileTree: React.FC<FileTreeProps> = ({
  entries,
  expandedDirs,
  onDirClick,
  onContextMenu,
  depth,
}) => {
  return (
    <div className="select-none">
      {entries.map((entry) => (
        <FileTreeItem
          key={entry.path}
          entry={entry}
          expandedDirs={expandedDirs}
          onDirClick={onDirClick}
          onContextMenu={onContextMenu}
          depth={depth}
        />
      ))}
    </div>
  );
};

interface FileTreeItemProps {
  entry: FileEntry;
  expandedDirs: Set<string>;
  onDirClick: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, path: string, isDirectory: boolean) => void;
  depth: number;
}

const FileTreeItem: React.FC<FileTreeItemProps> = ({
  entry,
  expandedDirs,
  onDirClick,
  onContextMenu,
  depth,
}) => {
  const isDirectory = entry.type === "directory";
  const isExpanded = expandedDirs.has(entry.path);
  const [children, setChildren] = useState<FileEntry[] | null>(null);
  const [loading, setLoading] = useState(false);

  const getIcon = () => {
    if (isDirectory) {
      return isExpanded ? "📂" : "📁";
    }
    const ext = entry.extension?.toLowerCase() || "";
    switch (ext) {
      case ".ts":
      case ".tsx":
        return "🔷";
      case ".js":
      case ".jsx":
        return "🟨";
      case ".json":
        return "📋";
      case ".md":
        return "📝";
      case ".css":
      case ".scss":
        return "🎨";
      case ".html":
        return "🌐";
      case ".rs":
        return "🦀";
      case ".toml":
      case ".yaml":
      case ".yml":
        return "⚙️";
      case ".png":
      case ".jpg":
      case ".jpeg":
      case ".gif":
      case ".svg":
        return "🖼️";
      case ".exe":
      case ".bat":
      case ".ps1":
        return "⚡";
      default:
        return "📄";
    }
  };

  const handleClick = useCallback(async () => {
    if (isDirectory) {
      onDirClick(entry.path);
      // Lazy load children
      if (!children && !loading) {
        setLoading(true);
        try {
          const { invoke } = await import("@tauri-apps/api/core");
          const result = await invoke<FileEntry[]>("ls", {
            path: entry.path,
          });
          setChildren(result);
        } catch {
          setChildren([]);
        }
        setLoading(false);
      }
    }
  }, [isDirectory, entry.path, onDirClick, children, loading]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      onContextMenu(e, entry.path, isDirectory);
    },
    [onContextMenu, entry.path, isDirectory]
  );

  return (
    <div>
      <div
        className="file-tree-item flex items-center gap-1.5 px-2 py-1 rounded text-sm hover:bg-slate-700/50"
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
      >
        <span className="flex-shrink-0 text-xs">
          {loading ? "⏳" : getIcon()}
        </span>
        <span className="truncate text-slate-200">{entry.name}</span>
      </div>

      {/* Render children if expanded and loaded */}
      {isDirectory && isExpanded && children && children.length > 0 && (
        <FileTree
          entries={children}
          expandedDirs={expandedDirs}
          onDirClick={onDirClick}
          onContextMenu={onContextMenu}
          depth={depth + 1}
        />
      )}
    </div>
  );
};

export default FileTree;
