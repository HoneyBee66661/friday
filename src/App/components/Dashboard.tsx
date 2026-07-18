import { useState } from "react";

function Dashboard() {
  const [systemInfo, setSystemInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getSystemInfo = async () => {
    setLoading(true);
    try {
      // Use Tauri invoke to get system info from Rust backend
      const { invoke } = await import("@tauri-apps/api/core");
      const info = await invoke<string>("get_system_info");
      setSystemInfo(info);
    } catch (e) {
      // Fallback for dev mode without Tauri
      setSystemInfo(
        `OS: ${navigator.platform}\nArch: ${navigator.userAgent}\nHostname: running in browser dev mode`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <h2>Welcome to Friday</h2>
        <p className="page-subtitle">Your personal productivity assistant</p>
      </div>

      <div className="welcome-card">
        <div className="welcome-icon">🚀</div>
        <div className="welcome-text">
          <h3>Getting Started</h3>
          <p>
            Friday is a cross-platform desktop app built with Tauri. Navigate
            using the sidebar to manage your tasks, notes, and settings.
          </p>
        </div>
      </div>

      <div className="info-grid">
        <div className="info-card">
          <div className="info-card-icon">💻</div>
          <h4>System Info</h4>
          <p>View details about your operating system and hardware</p>
          <button
            className="action-btn"
            onClick={getSystemInfo}
            disabled={loading}
          >
            {loading ? "Loading..." : "Get System Info"}
          </button>
          {systemInfo && (
            <pre className="system-info-output">{systemInfo}</pre>
          )}
        </div>

        <div className="info-card">
          <div className="info-card-icon">📊</div>
          <h4>Quick Stats</h4>
          <p>Your productivity at a glance</p>
          <div className="stats-list">
            <div className="stat-item">
              <span className="stat-label">Tasks Today</span>
              <span className="stat-value">0</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Notes</span>
              <span className="stat-value">0</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Active</span>
              <span className="stat-value badge-online">Online</span>
            </div>
          </div>
        </div>

        <div className="info-card">
          <div className="info-card-icon">🎯</div>
          <h4>Quick Actions</h4>
          <p>Common tasks to get you started</p>
          <div className="quick-actions">
            <div className="quick-action-item">
              <span>Create a new task</span>
              <span className="shortcut">Ctrl+T</span>
            </div>
            <div className="quick-action-item">
              <span>Open notes</span>
              <span className="shortcut">Ctrl+N</span>
            </div>
            <div className="quick-action-item">
              <span>Toggle sidebar</span>
              <span className="shortcut">Ctrl+B</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
