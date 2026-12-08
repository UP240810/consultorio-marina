import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#251B33", soft: "#4B3E5E", muted: "#716486", faint: "#A69BB8" },
        paper: "#F5F1FA",
        line: { DEFAULT: "#E6DDF0", strong: "#D2C3E4" },
        brand: {
          50: "#F6F2F9",
          100: "#ECE4F3",
          200: "#D7C8E6",
          300: "#B8A0D0",
          500: "#7D5BA6",
          600: "#62448A",
          700: "#4E366F",
          800: "#3C2A55",
          900: "#2B1D3F",
        },
        clay: { 50: "#FBF1EA", 100: "#F4DCCB", 500: "#B5643C", 600: "#9A5232" },
        sched: { bg: "#F1ECF7", line: "#DACDEA", text: "#4E366F", dot: "#8C6BB5" },
        conf: { bg: "#E4F0E8", line: "#BFDCCB", text: "#255C40", dot: "#3D8A67" },
        done: { bg: "#EFEFEC", line: "#D9DAD5", text: "#4F5552", dot: "#8E938F" },
        noshow: { bg: "#F8EEDC", line: "#EBD3A8", text: "#7A5418", dot: "#C08A3E" },
        cancel: { bg: "#FBF3F1", line: "#E2BDB6", text: "#9A4A40", dot: "#C9776C" },
        ok: "#3D8A67",
        risk: { DEFAULT: "#B5483D", bg: "#FBEFEC" },
        warn: "#C08A3E",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "8px",
      },
      boxShadow: {
        pop: "0 1px 2px rgba(31,42,44,0.06), 0 8px 24px -6px rgba(31,42,44,0.16)",
      },
    },
  },
  plugins: [],
};
export default config;
