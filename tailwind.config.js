/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: {
          950: "#0b0f19",
          900: "#0f1425",
          800: "#151b30",
          700: "#1c2340",
        },
        brand: {
          50: "#eef1ff",
          100: "#e0e5ff",
          200: "#c7cdfe",
          300: "#a5abfc",
          400: "#8b8ef9",
          500: "#6f6bf0",
          600: "#5a4fdd",
          700: "#4a3fc0",
          800: "#3d349b",
          900: "#342f7a",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,20,37,0.04), 0 8px 24px -8px rgba(15,20,37,0.08)",
        card: "0 2px 4px rgba(15,20,37,0.03), 0 12px 32px -12px rgba(15,20,37,0.10)",
        glow: "0 8px 30px -6px rgba(95,80,221,0.45)",
      },
      borderRadius: {
        "2.5xl": "1.25rem",
      },
    },
  },
  plugins: [],
};
