import { create } from "zustand";
import type {
  FileEntry,
  ClipboardOperation,
  ContextMenuState,
} from "../types";

interface FridayStore {
  // File explorer
  currentDir: string;
  fileEntries: FileEntry[];
  selectedPaths: Set<string>;
  expandedDirs: Set<string>;

  // Clipboard
  clipboard: { items: string[]; operation: ClipboardOperation };

  // Drawers
  leftOpen: boolean;
  leftWidth: number;
  rightOpen: boolean;
  rightWidth: number;

  // Terminal
  terminalHistory: string[];

  // Context menu
  contextMenu: ContextMenuState;

  // System info
  systemInfo: { os: string; os_version: string; arch: string; hostname: string } | null;

  // Actions
  setCurrentDir: (path: string) => void;
  setFileEntries: (entries: FileEntry[]) => void;
  toggleSelection: (path: string) => void;
  clearSelection: () => void;
  setSelectedPaths: (paths: Set<string>) => void;
  toggleExpandedDir: (path: string) => void;
  setExpandedDirs: (dirs: Set<string>) => void;
  setClipboard: (items: string[], operation: ClipboardOperation) => void;
  clearClipboard: () => void;
  setLeftOpen: (open: boolean) => void;
  setLeftWidth: (width: number) => void;
  setRightOpen: (open: boolean) => void;
  setRightWidth: (width: number) => void;
  addTerminalHistory: (line: string) => void;
  clearTerminalHistory: () => void;
  setContextMenu: (menu: ContextMenuState) => void;
  hideContextMenu: () => void;
  setSystemInfo: (info: { os: string; os_version: string; arch: string; hostname: string }) => void;
}

export const useFridayStore = create<FridayStore>()((set) => ({
  // Initial state
  currentDir: "",
  fileEntries: [],
  selectedPaths: new Set<string>(),
  expandedDirs: new Set<string>(),
  clipboard: { items: [], operation: null },
  leftOpen: true,
  leftWidth: 280,
  rightOpen: true,
  rightWidth: 360,
  terminalHistory: [],
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    targetPath: null,
    isDirectory: false,
  },
  systemInfo: null,

  // Actions
  setCurrentDir: (path: string) => set({ currentDir: path }),
  setFileEntries: (entries: FileEntry[]) => set({ fileEntries: entries }),
  toggleSelection: (path: string) =>
    set((state: FridayStore) => {
      const newSet = new Set(state.selectedPaths);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return { selectedPaths: newSet };
    }),
  clearSelection: () => set({ selectedPaths: new Set<string>() }),
  setSelectedPaths: (paths: Set<string>) => set({ selectedPaths: paths }),
  toggleExpandedDir: (path: string) =>
    set((state: FridayStore) => {
      const newSet = new Set(state.expandedDirs);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return { expandedDirs: newSet };
    }),
  setExpandedDirs: (dirs: Set<string>) => set({ expandedDirs: dirs }),
  setClipboard: (items: string[], operation: ClipboardOperation) =>
    set({ clipboard: { items, operation } }),
  clearClipboard: () =>
    set({ clipboard: { items: [], operation: null } }),
  setLeftOpen: (open: boolean) => set({ leftOpen: open }),
  setLeftWidth: (width: number) =>
    set({ leftWidth: Math.max(180, Math.min(600, width)) }),
  setRightOpen: (open: boolean) => set({ rightOpen: open }),
  setRightWidth: (width: number) =>
    set({ rightWidth: Math.max(200, Math.min(800, width)) }),
  addTerminalHistory: (line: string) =>
    set((state: FridayStore) => ({
      terminalHistory: [...state.terminalHistory, line],
    })),
  clearTerminalHistory: () => set({ terminalHistory: [] }),
  setContextMenu: (menu: ContextMenuState) => set({ contextMenu: menu }),
  hideContextMenu: () =>
    set({
      contextMenu: {
        visible: false,
        x: 0,
        y: 0,
        targetPath: null,
        isDirectory: false,
      },
    }),
  setSystemInfo: (info: { os: string; os_version: string; arch: string; hostname: string }) =>
    set({ systemInfo: info }),
}));
