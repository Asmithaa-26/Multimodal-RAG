/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#080c10",
        card: "#0f1620",
        border: "#1e293b",
        primary: {
          DEFAULT: "#06b6d4", // Cyan
          hover: "#0891b2",
          glow: "rgba(6, 182, 212, 0.15)"
        },
        secondary: {
          DEFAULT: "#10b981", // Emerald
          hover: "#059669"
        },
        muted: "#64748b",
        alert: "#f43f5e" // Rose
      },
      fontFamily: {
        mono: ["var(--font-mono)", "Courier New", "monospace"],
      },
    },
  },
  plugins: [],
}
