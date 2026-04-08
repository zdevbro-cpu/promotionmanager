/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#d9e7ff",
          500: "#2f5fa8",
          700: "#1f457f",
          900: "#102948"
        }
      }
    }
  },
  plugins: []
};
