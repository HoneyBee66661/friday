import React, { useEffect, useState } from "react";
import type { SystemInfo as SystemInfoType } from "../types";

const WelcomeScreen: React.FC = () => {
  const [systemInfo, setSystemInfo] = useState<SystemInfoType | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSystemInfo = async () => {
    setLoading(true);
    setError(null);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const info = await invoke<SystemInfoType>("get_system_info");
      setSystemInfo(info);
    } catch (err) {
      // Fallback info for development
      setSystemInfo({
        os: navigator.platform || "Unknown",
        os_version: "",
        arch: "",
        hostname: "friday-dev",
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSystemInfo();
  }, []);

  const quickActions = [
    {
      label: "Open Folder",
      description: "Browse and select a folder",
      icon: "📂",
      action: "open_folder",
    },
    {
      label: "System Info",
      description: "View system information",
      icon: "💻",
      action: "system_info",
    },
    {
      label: "Terminal",
      description: "Open integrated terminal",
      icon: "⚡",
      action: "terminal",
    },
  ];

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
      {/* Logo / Title */}
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-slate-100 mb-2">
          Welcome to <span className="text-blue-400">Friday</span>
        </h1>
        <p className="text-slate-400 text-lg">
          Tauri v2 Windows Workspace
        </p>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-4 mb-10 max-w-lg w-full">
        {quickActions.map((action) => (
          <div
            key={action.action}
            className="welcome-card flex flex-col items-center text-center cursor-pointer"
            onClick={() => {
              if (action.action === "system_info") {
                loadSystemInfo();
              }
            }}
          >
            <span className="text-3xl mb-2">{action.icon}</span>
            <span className="text-sm font-medium text-slate-200">
              {action.label}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              {action.description}
            </span>
          </div>
        ))}
      </div>

      {/* Getting started */}
      <div className="welcome-card max-w-lg w-full mb-6">
        <h2 className="text-lg font-semibold text-slate-200 mb-3">
          Getting Started
        </h2>
        <ul className="space-y-2 text-sm text-slate-400">
          <li className="flex items-start gap-2">
            <span className="text-blue-400">1.</span>
            <span>
              Press <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-xs">Ctrl+B</kbd> to toggle the file explorer
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-400">2.</span>
            <span>
              Press <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-xs">Ctrl+`</kbd> to toggle the terminal
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-blue-400">3.</span>
            <span>Right-click files and folders for more options</span>
          </li>
        </ul>
      </div>

      {/* System info card */}
      <div className="welcome-card max-w-lg w-full">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-slate-200">
            System Information
          </h2>
          <button
            className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer bg-transparent border-none"
            onClick={loadSystemInfo}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="text-red-400 text-sm mb-2">{error}</div>
        )}

        {systemInfo ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-slate-500">OS:</span>
              <span className="ml-2 text-slate-200">{systemInfo.os}</span>
            </div>
            {systemInfo.os_version && (
              <div>
                <span className="text-slate-500">Version:</span>
                <span className="ml-2 text-slate-200">
                  {systemInfo.os_version}
                </span>
              </div>
            )}
            {systemInfo.arch && (
              <div>
                <span className="text-slate-500">Architecture:</span>
                <span className="ml-2 text-slate-200">{systemInfo.arch}</span>
              </div>
            )}
            <div>
              <span className="text-slate-500">Hostname:</span>
              <span className="ml-2 text-slate-200">
                {systemInfo.hostname || "Unknown"}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-slate-500 text-sm">Loading system info...</div>
        )}
      </div>
    </div>
  );
};

export default WelcomeScreen;
