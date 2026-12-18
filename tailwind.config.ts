import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/pages/**/*.{js,ts,jsx,tsx,mdx}", "./src/components/**/*.{js,ts,jsx,tsx,mdx}", "./src/app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172033",
        muted: "#6b7280",
        cream: "#f7f8f4",
        mint: "#f0e5ff",
        forest: "#9b5cff",
        coral: "#ef8f72"
      },
      boxShadow: { card: "0 12px 35px rgba(23, 32, 51, .07)" }
    }
  },
  plugins: []
};

export default config;
