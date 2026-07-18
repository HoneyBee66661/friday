import React, { useEffect, useRef, useCallback } from "react";
import { useFridayStore } from "../stores/fridayStore";

declare global {
  interface Window {
    Terminal: unknown;
  }
}

const RightDrawer: React.FC = () => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermInstance = useRef<any>(null);
  const fitAddonRef = useRef<any>(null);
  const { addTerminalHistory, setRightOpen } = useFridayStore();

  const initXterm = useCallback(async () => {
    if (!terminalRef.current || xtermInstance.current) return;

    try {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");

      const term = new Terminal({
        cursorBlink: true,
        cursorStyle: "bar",
        fontSize: 13,
        fontFamily: "'Cascadia Code', 'Fira Code', 'Consolas', monospace",
        theme: {
          background: "#0f172a",
          foreground: "#e2e8f0",
          cursor: "#3b82f6",
          cursorAccent: "#0f172a",
          selectionBackground: "#334155",
          black: "#1e293b",
          red: "#ef4444",
          green: "#22c55e",
          yellow: "#eab308",
          blue: "#3b82f6",
          magenta: "#a855f7",
          cyan: "#06b6d4",
          white: "#e2e8f0",
          brightBlack: "#475569",
          brightRed: "#f87171",
          brightGreen: "#4ade80",
          brightYellow: "#facc15",
          brightBlue: "#60a5fa",
          brightMagenta: "#c084fc",
          brightCyan: "#22d3ee",
          brightWhite: "#f8fafc",
        },
        allowTransparency: false,
        rows: 24,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      fitAddonRef.current = fitAddon;

      term.open(terminalRef.current);
      fitAddon.fit();

      // Write welcome message
      term.writeln(
        "\x1b[36mFriday Terminal v0.1.0\x1b[0m"
      );
      term.writeln(
        "\x1b[33mType 'help' for available commands\x1b[0m"
      );
      term.writeln("");

      // PowerShell-style prompt
      let currentLine = "";
      const writePrompt = () => {
        term.write("\r\n\x1b[32mPS\x1b[0m \\w> ");
      };
      writePrompt();

      // Handle input
      term.onData((data: string) => {
        // Backspace
        if (data === "\x7f") {
          if (currentLine.length > 0) {
            currentLine = currentLine.slice(0, -1);
            term.write("\b \b");
          }
          return;
        }

        // Enter
        if (data === "\r") {
          term.writeln("");
          const line = currentLine.trim();
          if (line) {
            addTerminalHistory(line);
            handleCommand(term, line);
          }
          currentLine = "";
          writePrompt();
          return;
        }

        // Regular input
        currentLine += data;
        term.write(data);
      });

      xtermInstance.current = term;

      // Handle resize
      const handleResize = () => {
        if (fitAddonRef.current) {
          try {
            fitAddonRef.current.fit();
          } catch {
            // Ignore fit errors on resize
          }
        }
      };

      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    } catch (err) {
      console.error("Failed to initialize xterm:", err);
      // Fallback: render a simple terminal-like div
      if (terminalRef.current) {
        terminalRef.current.innerHTML = `
          <div style="padding:12px;font-family:monospace;color:#94a3b8;font-size:13px;">
            <div style="color:#22c55e;">Friday Terminal v0.1.0</div>
            <div style="color:#eab308;">xterm.js could not be loaded. Terminal UI unavailable.</div>
            <div style="margin-top:8px;">
              <span style="color:#22c55e;">PS</span> \\w&gt; <span id="fallback-cursor">_</span>
            </div>
          </div>
        `;
      }
    }
  }, [addTerminalHistory]);

  const handleCommand = (term: any, command: string) => {
    const cmd = command.toLowerCase().trim();

    switch (cmd) {
      case "help":
        term.writeln("Available commands:");
        term.writeln("  help        - Show this help");
        term.writeln("  clear/cls   - Clear terminal");
        term.writeln("  date        - Show current date/time");
        term.writeln("  echo        - Echo text");
        term.writeln("  whoami      - Show current user");
        term.writeln("  exit        - Exit terminal");
        break;
      case "clear":
      case "cls":
        term.clear();
        break;
      case "date":
        term.writeln(new Date().toString());
        break;
      case "exit":
        term.writeln("Exiting terminal...");
        setRightOpen(false);
        break;
      default:
        if (cmd.startsWith("echo ")) {
          term.writeln(command.slice(5));
        } else if (cmd === "whoami") {
          term.writeln("friday-user");
        } else if (cmd.trim()) {
          // Try to run via Tauri shell command
          term.writeln(`\x1b[33mRunning: ${command}\x1b[0m`);
          runShellCommand(term, command);
        }
    }
  };

  const runShellCommand = async (term: any, command: string) => {
    try {
      const { Command } = await import("@tauri-apps/plugin-shell");
      const cmd = Command.create("powershell", [
        "-Command",
        command,
      ]);
      const output = await cmd.execute();
      if (output.stdout) {
        term.writeln(output.stdout.trimEnd());
      }
      if (output.stderr) {
        term.writeln(`\x1b[31m${output.stderr.trimEnd()}\x1b[0m`);
      }
    } catch (err) {
      term.writeln(`\x1b[31mCommand failed: Unable to execute shell command\x1b[0m`);
    }
  };

  useEffect(() => {
    initXterm();

    return () => {
      if (xtermInstance.current) {
        try {
          xtermInstance.current.dispose();
        } catch {
          // Ignore dispose errors
        }
        xtermInstance.current = null;
      }
    };
  }, [initXterm]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700 flex-shrink-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Terminal
        </span>
      </div>

      {/* Terminal container */}
      <div ref={terminalRef} className="flex-1 min-h-0" />
    </div>
  );
};

export default RightDrawer;
