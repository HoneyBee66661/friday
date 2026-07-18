/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        friday: {
          bg: "#0f172a",
          sidebar: "#1e293b",
          surface: "#334155",
          border: "#475569",
          accent: "#3b82f6",
          text: "#f1f5f9",
          muted: "#94a3b8",
        },
      },
    },
  },
  plugins: [],
};
