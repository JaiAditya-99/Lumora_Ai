import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#132238",
        muted: "#465E78",
        canvas: "#F3F8FF",
        line: "#CFE0F5",
        electric: "#00A3FF",
        brand: {
          50: "#EEF6FF",
          100: "#D6EAFF",
          200: "#ADD4FF",
          400: "#4DA3FF",
          600: "#0077FF",
          700: "#0062DB",
          800: "#004EB3",
          900: "#003985",
        },
        navy: {
          900: "#0A192F",
          800: "#122645",
        },
        success: {
          50: "#ECFDF3",
          700: "#067647",
        },
        amber: {
          100: "#FFF4D6",
          800: "#7A4A00",
        },
        danger: {
          50: "#FFF2F2",
          600: "#C8282E",
          700: "#A51C22",
          900: "#6B1118",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(10,25,47,.04), 0 12px 32px rgba(0,98,219,.08)",
        glow: "0 8px 28px rgba(0,119,255,.18)",
      },
      fontFamily: {
        sans: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
