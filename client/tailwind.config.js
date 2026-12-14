/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          900: "#101b33",
          800: "#172642",
        },
        workspace: "#f4f6fa",
      },
    },
  },
  plugins: [],
};
