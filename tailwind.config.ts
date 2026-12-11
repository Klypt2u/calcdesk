import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0b1628",
          900: "#10203a",
          800: "#172c4c",
          700: "#203a61",
          600: "#2e4d78",
          500: "#46688f",
          100: "#e4ebf3",
          50: "#f1f5f9",
        },
        ink: {
          950: "#111417",
          900: "#1a1e23",
          800: "#252b32",
          700: "#353d46",
          600: "#4d5762",
          500: "#69737e",
          400: "#8b949d",
          300: "#b7bec5",
          200: "#d9dde1",
          100: "#eceef0",
          50: "#f6f7f8",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        key: "0 1px 0 rgba(17,20,23,0.14), 0 1px 2px rgba(17,20,23,0.08)",
        panel: "0 12px 32px rgba(11,22,40,0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
