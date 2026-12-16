import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", "var(--font-noto-deva)", "var(--font-noto-tamil)", "var(--font-noto-bengali)", "Segoe UI", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-noto-deva)", "var(--font-noto-tamil)", "var(--font-noto-bengali)", "Segoe UI", "system-ui", "sans-serif"],
      },
      colors: {
        // Cool slate neutrals (replaces Tailwind's default zinc) so every screen shares one palette.
        zinc: {
          50: "#F6F7F8", 100: "#EEF0F2", 200: "#E1E5E9", 300: "#D0D6DC", 400: "#A9B3BD",
          500: "#7A8794", 600: "#5B6672", 700: "#444F5B", 800: "#2B3540", 900: "#1B2430", 950: "#121921",
        },
        ink: { DEFAULT: "#17324D", soft: "#24496E", pale: "#D7E4F2" },
      },
    },
  },
  plugins: [],
};
export default config;
