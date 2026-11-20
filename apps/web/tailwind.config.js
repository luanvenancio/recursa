/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Paleta do protótipo /lab (src/lab). Contrastes conferidos para texto sobre branco.
      colors: {
        tinta: "#12303B",
        suave: "#4F6670",
        linha: "#DCE3E6",
        papel: "#F5F7F8",
        ganho: "#1E7A4F",
        perda: "#A8433B",
        alerta: "#8F5400",
      },
    },
  },
  plugins: [],
};
