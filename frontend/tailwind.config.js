/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0f1720",
        mist: "#f5efe5",
        ember: "#ff6b35",
        pine: "#1f5c4a",
        gold: "#f3b233",
        slate: "#304255",
      },
      boxShadow: {
        card: "0 24px 60px rgba(15, 23, 32, 0.12)",
      },
      backgroundImage: {
        grid: "linear-gradient(rgba(15, 23, 32, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(15, 23, 32, 0.08) 1px, transparent 1px)",
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["'Trebuchet MS'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
