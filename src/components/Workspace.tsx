import React, { useCallback, useEffect, useState } from "react";
import { useFridayStore } from "../stores/fridayStore";
import WelcomeScreen from "./WelcomeScreen";
import type { FileEntry } from "../types";

const Workspace: React.FC = () => {
  const {
    currentDir,
    fileEntries,
    selectedPaths,
    clipboard,
    toggleSelection,
    clearSelection,
    setClipboard,
    clearClipboard,
    setFileEntries,
  } = useFridayStore();

  const [showWelcome, setShowWelcome] = useState(true);

  // If a directory is selected, show file list
  useEffect(() => {
    setShowWelcome(!currentDir);
  }, [currentDir]);

  const formatSize = (bytes: number): string => {
    if (bytes === 0) return "-";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) {
      size /= 1024;
      i++;
    }
    return `${size.toFixed(1)} ${units[i]}`;
  };

  const formatDate = (dateStr: string): string => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const getIcon = (entry: FileEntry): string => {
    if (entry.type === "directory") return "📁";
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
      case ".png":
      case ".jpg":
      case ".jpeg":
      case ".gif":
      case ".svg":
        return "🖼️";
      default:
        return "📄";
    }
  };

  const handleNewFile = useCallback(async () => {
    const name = prompt("Enter file name:");
    if (!name || !currentDir) return;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("write_file", { path: `${currentDir}/${name}`, content: "" });
      // Refresh
      const entries = await invoke<FileEntry[]>("ls", {
        path: currentDir,
      });
      setFileEntries(entries);
    } catch (err) {
      console.error("Failed to create file:", err);
    }
  }, [currentDir, setFileEntries]);

  const handleCopy = useCallback(() => {
    if (selectedPaths.size === 0) return;
    setClipboard(Array.from(selectedPaths), "copy");
  }, [selectedPaths, setClipboard]);

  const handleCut = useCallback(() => {
    if (selectedPaths.size === 0) return;
    setClipboard(Array.from(selectedPaths), "cut");
  }, [selectedPaths, setClipboard]);

  const handlePaste = useCallback(async () => {
    if (!clipboard.operation || clipboard.items.length === 0) return;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const sources = clipboard.items;
      const dest = currentDir;
      if (clipboard.operation === "copy") {
        await invoke("copy_items", { sources, dest });
      } else {
        await invoke("move_items", { sources, dest });
      }
      clearClipboard();
      // Refresh
      const entries = await invoke<FileEntry[]>("ls", {
        path: currentDir,
      });
      setFileEntries(entries);
    } catch (err) {
      console.error("Failed to paste:", err);
    }
  }, [clipboard, currentDir, clearClipboard, setFileEntries]);

  const handleDelete = useCallback(async () => {
    if (selectedPaths.size === 0) return;
    const confirm = window.confirm(
      `Delete ${selectedPaths.size} item(s)? This cannot be undone.`
    );
    if (!confirm) return;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const paths = Array.from(selectedPaths);
      await invoke("delete_items", { paths });
      clearSelection();
      // Refresh
      const entries = await invoke<FileEntry[]>("ls", {
        path: currentDir,
      });
      setFileEntries(entries);
    } catch (err) {
      console.error("Failed to delete:", err);
    }
  }, [selectedPaths, currentDir, clearSelection, setFileEntries]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "c") handleCopy();
      if (e.ctrlKey && e.key === "x") handleCut();
      if (e.ctrlKey && e.key === "v") handlePaste();
      if (e.key === "Delete") handleDelete();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [handleCopy, handleCut, handlePaste, handleDelete]);

  if (showWelcome) {
    return (
      <div className="flex-1 flex flex-col min-w-0">
        <WelcomeScreen />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Toolbar */}
      <div className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 border-b border-slate-700">
        <button className="toolbar-btn" onClick={handleNewFile} title="New File">
          + New
        </button>
        <div className="w-px h-5 bg-slate-600 mx-1" />
        <button
          className="toolbar-btn"
          onClick={handleCopy}
          disabled={selectedPaths.size === 0}
          title="Copy (Ctrl+C)"
        >
          Copy
        </button>
        <button
          className="toolbar-btn"
          onClick={handleCut}
          disabled={selectedPaths.size === 0}
          title="Cut (Ctrl+X)"
        >
          Cut
        </button>
        <button
          className="toolbar-btn"
          onClick={handlePaste}
          disabled={!clipboard.operation || clipboard.items.length === 0}
          title="Paste (Ctrl+V)"
        >
          Paste
        </button>
        <div className="w-px h-5 bg-slate-600 mx-1" />
        <button
          className="toolbar-btn"
          onClick={handleDelete}
          disabled={selectedPaths.size === 0}
          title="Delete (Del)"
        >
          Delete
        </button>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto">
        {/* Column headers */}
        <div className="flex items-center px-4 py-1.5 text-xs text-slate-500 border-b border-slate-700 bg-slate-850">
          <span className="w-8 flex-shrink-0" />
          <span className="flex-1">Name</span>
          <span className="w-20 text-right">Size</span>
          <span className="w-48 text-right">Modified</span>
        </div>

        {/* File entries */}
        {fileEntries.map((entry) => (
          <div
            key={entry.path}
            className={`flex items-center px-4 py-1.5 text-sm cursor-pointer hover:bg-slate-700/50 ${
              selectedPaths.has(entry.path)
                ? "bg-blue-900/30 hover:bg-blue-900/40"
                : ""
            }`}
            onClick={() => toggleSelection(entry.path)}
          >
            <span className="w-8 flex-shrink-0 text-xs">{getIcon(entry)}</span>
            <span className="flex-1 truncate text-slate-200">
              {entry.name}
              {entry.isHidden && (
                <span className="ml-2 text-xs text-slate-500">(hidden)</span>
              )}
            </span>
            <span className="w-20 text-right text-slate-400 text-xs">
              {formatSize(entry.size)}
            </span>
            <span className="w-48 text-right text-slate-400 text-xs">
              {formatDate(entry.modified)}
            </span>
          </div>
        ))}

        {fileEntries.length === 0 && (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">
            Empty directory
          </div>
        )}
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-4 py-1 text-xs text-slate-500 bg-slate-800 border-t border-slate-700">
        <span>
          {fileEntries.length} item{fileEntries.length !== 1 ? "s" : ""}
          {selectedPaths.size > 0 && ` (${selectedPaths.size} selected)`}
        </span>
        <span>
          {clipboard.operation && clipboard.items.length > 0
            ? `${clipboard.operation === "copy" ? "Copy" : "Cut"}: ${clipboard.items.length} item(s)`
            : ""}
        </span>
      </div>
    </div>
  );
};

export default Workspace;
