import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#102033", muted: "#4D6177", canvas: "#F8FAFC", line: "#D7E0EA",
        brand: { 50: "#EDF8F6", 100: "#D5F0EB", 600: "#067A6B", 700: "#056357", 800: "#064E46", 900: "#063D38" },
        navy: { 900: "#071D2B", 800: "#0B2A3D" },
        amber: { 100: "#FFF1C7", 800: "#784B00" },
        danger: { 50: "#FFF3F2", 600: "#C62F35", 700: "#A91F28", 900: "#6B1118" }
      },
      boxShadow: { soft: "0 1px 2px rgba(7,29,43,.05), 0 12px 30px rgba(7,29,43,.07)" },
      fontFamily: { sans: ["Arial", "Helvetica", "sans-serif"] }
    }
  },
  plugins: []
} satisfies Config;
