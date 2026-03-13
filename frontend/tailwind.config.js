/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        shadow: {
          900: "#0a0a0f",
          800: "#0d0d1a",
          700: "#1a1a2e",
          600: "#16213e",
          500: "#0f3460",
          accent: "#e94560",
          gold: "#f0a500",
          green: "#00d4aa",
        },
      },
    },
  },
  plugins: [],
};
