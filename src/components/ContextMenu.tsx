import React, { useCallback } from "react";
import { useFridayStore } from "../stores/fridayStore";

const contextMenuActions = [
  { id: "copy", label: "Copy", shortcut: "Ctrl+C" },
  { id: "cut", label: "Cut", shortcut: "Ctrl+X" },
  { id: "paste", label: "Paste", shortcut: "Ctrl+V" },
  { id: "delete", label: "Delete", shortcut: "Del", danger: true },
  { id: "rename", label: "Rename", shortcut: "F2" },
];

const ContextMenu: React.FC = () => {
  const {
    contextMenu,
    hideContextMenu,
    clipboard,
    setClipboard,
    currentDir,
    setFileEntries,
  } = useFridayStore();

  const handleAction = useCallback(
    async (actionId: string) => {
      const targetPath = contextMenu.targetPath;
      if (!targetPath) {
        hideContextMenu();
        return;
      }

      try {
        const { invoke } = await import("@tauri-apps/api/core");

        switch (actionId) {
          case "copy":
            setClipboard([targetPath], "copy");
            break;
          case "cut":
            setClipboard([targetPath], "cut");
            break;
          case "paste":
            if (!clipboard.operation || clipboard.items.length === 0) break;
            {
              const sources = clipboard.items;
              const dest = targetPath;
              if (clipboard.operation === "copy") {
                await invoke("copy_items", { sources, dest });
              } else {
                await invoke("move_items", { sources, dest });
              }
            }
            // Refresh
            const pasteEntries = await invoke("ls", {
              path: currentDir,
            });
            setFileEntries(pasteEntries as any);
            break;
          case "delete": {
            const confirm = window.confirm(
              `Delete "${targetPath}"? This cannot be undone.`
            );
            if (!confirm) break;
            await invoke("delete_items", { paths: [targetPath] });
            // Refresh
            const deleteEntries = await invoke("ls", {
              path: currentDir,
            });
            setFileEntries(deleteEntries as any);
            break;
          }
          case "rename": {
            const newName = prompt("Enter new name:");
            if (!newName) break;
            const parts = targetPath.split("\\");
            parts[parts.length - 1] = newName;
            const newPath = parts.join("\\");
            await invoke("rename_item", { old: targetPath, new: newPath });
            // Refresh
            const renameEntries = await invoke("ls", {
              path: currentDir,
            });
            setFileEntries(renameEntries as any);
            break;
          }
        }
      } catch (err) {
        console.error(`Context menu action '${actionId}' failed:`, err);
      }

      hideContextMenu();
    },
    [contextMenu, clipboard, currentDir, hideContextMenu, setClipboard, setFileEntries]
  );

  if (!contextMenu.visible) return null;

  return (
    <div
      className="context-menu fixed bg-slate-800 border border-slate-600 rounded-lg shadow-2xl py-1"
      style={{
        left: contextMenu.x,
        top: contextMenu.y,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {contextMenuActions.map((action, idx) => (
        <React.Fragment key={action.id}>
          <div
            className={`context-menu-item flex items-center justify-between gap-8 text-sm ${
              action.danger
                ? "text-red-400 hover:bg-red-900/50"
                : "text-slate-200 hover:bg-slate-700"
            }`}
            onClick={() => handleAction(action.id)}
          >
            <span>{action.label}</span>
            <span className="text-xs text-slate-500">{action.shortcut}</span>
          </div>
          {idx === 2 && (
            <div className="h-px bg-slate-600 my-1 mx-2" />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export default ContextMenu;
