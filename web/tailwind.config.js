/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./public/**/*.html",
    "./public/js/**/*.js"
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#080c14",
        surface: {
          DEFAULT: "#0f172a",
          secondary: "#162032",
          tertiary: "#1e293b",
          border: "#334155",
        },
        bullish: {
          DEFAULT: "#10b981",
          hover: "#059669",
          muted: "rgba(16, 185, 129, 0.15)",
          border: "rgba(16, 185, 129, 0.3)",
        },
        bearish: {
          DEFAULT: "#ef4444",
          hover: "#dc2626",
          muted: "rgba(239, 68, 68, 0.15)",
          border: "rgba(239, 68, 68, 0.3)",
        },
        neutral: {
          DEFAULT: "#f59e0b",
          hover: "#d97706",
          muted: "rgba(245, 158, 11, 0.15)",
          border: "rgba(245, 158, 11, 0.3)",
        },
        accent: {
          DEFAULT: "#06b6d4",
          hover: "#0891b2",
          muted: "rgba(6, 182, 212, 0.15)",
          border: "rgba(6, 182, 212, 0.3)",
        }
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      boxShadow: {
        'bullish-glow': '0 0 20px -3px rgba(16, 185, 129, 0.35)',
        'bearish-glow': '0 0 20px -3px rgba(239, 68, 68, 0.35)',
        'neutral-glow': '0 0 20px -3px rgba(245, 158, 11, 0.35)',
        'accent-glow': '0 0 20px -3px rgba(6, 182, 212, 0.35)',
      }
    },
  },
  plugins: [],
};
