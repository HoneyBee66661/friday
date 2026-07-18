import React, { useCallback, useEffect, useRef, useState } from "react";
import { useFridayStore } from "../stores/fridayStore";
import LeftDrawer from "./LeftDrawer";
import Workspace from "./Workspace";
import RightDrawer from "./RightDrawer";
import ContextMenu from "./ContextMenu";

const App: React.FC = () => {
  const {
    leftOpen,
    leftWidth,
    rightOpen,
    rightWidth,
    setLeftWidth,
    setRightWidth,
    setLeftOpen,
    setRightOpen,
    hideContextMenu,
    contextMenu,
  } = useFridayStore();

  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  // Resize state
  const [resizing, setResizing] = useState<"left" | "right" | null>(null);

  // Handle left resize
  const handleLeftMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setResizing("left");
  }, []);

  // Handle right resize
  const handleRightMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setResizing("right");
  }, []);

  // Global mouse move
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (resizing === "left") {
        setLeftWidth(e.clientX);
      } else if (resizing === "right") {
        setRightWidth(window.innerWidth - e.clientX);
      }
    };

    const handleMouseUp = () => {
      setResizing(null);
    };

    if (resizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [resizing, setLeftWidth, setRightWidth]);

  // Close context menu on click outside
  useEffect(() => {
    if (!contextMenu.visible) return;
    const handler = () => hideContextMenu();
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [contextMenu.visible, hideContextMenu]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+B: toggle left drawer
      if (e.ctrlKey && e.key === "b") {
        e.preventDefault();
        setLeftOpen(!leftOpen);
      }
      // Ctrl+`: toggle right drawer
      if (e.ctrlKey && e.key === "`") {
        e.preventDefault();
        setRightOpen(!rightOpen);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [leftOpen, rightOpen, setLeftOpen, setRightOpen]);

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-slate-900 text-slate-100"
      onContextMenu={(e) => {
        // Only prevent default context menu on drawers
        const target = e.target as HTMLElement;
        if (
          target.closest(".drawer-panel") ||
          target.closest(".file-tree-item")
        ) {
          e.preventDefault();
        }
      }}
    >
      {/* Left drawer */}
      {leftOpen && (
        <>
          <div
            ref={leftRef}
            className="drawer-panel flex-shrink-0 overflow-hidden bg-slate-800 border-r border-slate-700"
            style={{ width: leftWidth }}
          >
            <LeftDrawer />
          </div>
          <div
            className="resize-handle"
            onMouseDown={handleLeftMouseDown}
          />
        </>
      )}

      {/* Left drawer toggle when closed */}
      {!leftOpen && (
        <button
          className="drawer-toggle left-0 rounded-l-none"
          onClick={() => setLeftOpen(true)}
          title="Open Explorer (Ctrl+B)"
        >
          ▶
        </button>
      )}

      {/* Center workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <Workspace />
      </div>

      {/* Right drawer toggle when closed */}
      {!rightOpen && (
        <button
          className="drawer-toggle right-0 rounded-r-none"
          onClick={() => setRightOpen(true)}
          title="Open Terminal (Ctrl+`)"
        >
          ◀
        </button>
      )}

      {/* Right drawer */}
      {rightOpen && (
        <>
          <div
            className="resize-handle"
            onMouseDown={handleRightMouseDown}
          />
          <div
            ref={rightRef}
            className="drawer-panel flex-shrink-0 overflow-hidden bg-slate-800 border-l border-slate-700"
            style={{ width: rightWidth }}
          >
            <RightDrawer />
          </div>
        </>
      )}

      {/* Context menu */}
      <ContextMenu />
    </div>
  );
};

export default App;
