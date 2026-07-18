import React, { useCallback, useEffect, useState } from "react";
import { useFridayStore } from "../stores/fridayStore";
import FileTree from "./FileTree";
import type { ContextMenuState, FileEntry } from "../types";

const LeftDrawer: React.FC = () => {
  const {
    currentDir,
    setCurrentDir,
    expandedDirs,
    toggleExpandedDir,
    setFileEntries,
    setContextMenu,
    contextMenu,
    hideContextMenu,
  } = useFridayStore();

  const [dirs, setDirs] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Load root directories on mount
  useEffect(() => {
    loadRootDirs();
  }, []);

  const loadRootDirs = async () => {
    setLoading(true);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const drives = await invoke<{ letter: string }[]>("get_drives");
      const entries: FileEntry[] = drives.map((d) => ({
        name: `${d.letter}:`,
        path: `${d.letter}:\\`,
        type: "directory" as const,
        size: 0,
        modified: "",
        isHidden: false,
        extension: "",
      }));
      setDirs(entries);
      if (entries.length > 0 && !currentDir) {
        setCurrentDir(entries[0].path);
      }
    } catch {
      // Fallback: show some common directories
      const fallback: FileEntry[] = [
        {
          name: "C:",
          path: "C:\\",
          type: "directory",
          size: 0,
          modified: "",
          isHidden: false,
          extension: "",
        },
        {
          name: "D:",
          path: "D:\\",
          type: "directory",
          size: 0,
          modified: "",
          isHidden: false,
          extension: "",
        },
      ];
      setDirs(fallback);
    }
    setLoading(false);
  };

  const handleDirClick = useCallback(
    async (path: string) => {
      toggleExpandedDir(path);
      setCurrentDir(path);

      // Load directory contents
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const entries = await invoke<FileEntry[]>("ls", {
          path,
        });
        setFileEntries(entries);
      } catch {
        // Silently fail - directory might not be accessible
      }
    },
    [setCurrentDir, setFileEntries, toggleExpandedDir]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, path: string, isDirectory: boolean) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({
        visible: true,
        x: e.clientX,
        y: e.clientY,
        targetPath: path,
        isDirectory,
      });
    },
    [setContextMenu]
  );

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Explorer
        </span>
      </div>

      {/* File tree */}
      <div className="flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="text-slate-500 text-sm px-2 py-4 text-center">
            Loading...
          </div>
        ) : (
          <FileTree
            entries={dirs}
            expandedDirs={expandedDirs}
            onDirClick={handleDirClick}
            onContextMenu={handleContextMenu}
            depth={0}
          />
        )}
      </div>
    </div>
  );
};

export default LeftDrawer;
