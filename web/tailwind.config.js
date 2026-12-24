/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./public/**/*.html",
    "./public/js/**/*.js",
    // The demo page, and the extension components it imports.
    "./public/app/**/*.{ts,tsx}",
    "../extension/src/sidepanel/components/VerdictCard.tsx",
    "../extension/src/sidepanel/components/TradeMatrix.tsx",
    "../extension/src/sidepanel/components/ConfluenceList.tsx"
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ground: "#0B0E12",
        raised: "#12161C",
        "raised-2": "#171C24",
        ink: "#E8ECEF",
        muted: "#8B96A1",
        hairline: "rgba(232,236,239,0.1)",
        teal: {
          DEFAULT: "#1C9873",
          2: "#22AB81",
        },
        red: "#E5484D",
        amber: "#E5A445",
      },
      fontFamily: {
        display: ["Space Grotesk", "system-ui", "sans-serif"],
        sans: ["Public Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        10: ["10px", "1.4"],
        11: ["11px", "1.5"],
        12: ["12px", "1.5"],
        13: ["13px", "1.5"],
        14: ["14px", "1.5"],
        15: ["15px", "1.4"],
        17: ["17px", "1.3"],
        19: ["19px", "1.2"],
      },
      borderRadius: {
        chip: "7px",
        card: "12px",
        row: "8px",
      },
    },
  },
  plugins: [],
};
