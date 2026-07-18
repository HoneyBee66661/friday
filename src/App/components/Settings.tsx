import { useState } from "react";

function Settings() {
  const [theme] = useState("dark");
  const [notifications, setNotifications] = useState(true);

  return (
    <div className="page settings-page">
      <div className="page-header">
        <h2>Settings</h2>
        <p className="page-subtitle">Configure your preferences</p>
      </div>

      <div className="settings-section">
        <h3>Appearance</h3>
        <div className="settings-item">
          <div className="settings-item-info">
            <span className="settings-label">Theme</span>
            <span className="settings-desc">Current theme</span>
          </div>
          <span className="settings-value">{theme === "dark" ? "Dark" : "Light"}</span>
        </div>
      </div>

      <div className="settings-section">
        <h3>Notifications</h3>
        <div className="settings-item">
          <div className="settings-item-info">
            <span className="settings-label">Enable Notifications</span>
            <span className="settings-desc">Receive task reminders</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={notifications}
              onChange={() => setNotifications(!notifications)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div className="settings-section">
        <h3>About</h3>
        <div className="settings-item">
          <div className="settings-item-info">
            <span className="settings-label">Friday</span>
            <span className="settings-desc">Version 0.1.0</span>
          </div>
        </div>
        <div className="settings-item">
          <div className="settings-item-info">
            <span className="settings-label">Built with</span>
            <span className="settings-desc">Tauri + React + TypeScript</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
