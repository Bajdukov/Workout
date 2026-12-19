import type { Config } from "tailwindcss";

const scaledFont = (size: string, lineHeight: string): [string, { lineHeight: string }] => [
  `calc(${size} * var(--text-scale))`,
  { lineHeight: `calc(${lineHeight} * var(--text-scale))` },
];

const config: Config = {
  content: ["./src/pages/**/*.{js,ts,jsx,tsx,mdx}", "./src/components/**/*.{js,ts,jsx,tsx,mdx}", "./src/app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontSize: {
        xs: scaledFont("0.75rem", "1rem"),
        sm: scaledFont("0.875rem", "1.25rem"),
        base: scaledFont("1rem", "1.5rem"),
        lg: scaledFont("1.125rem", "1.75rem"),
        xl: scaledFont("1.25rem", "1.75rem"),
        "2xl": scaledFont("1.5rem", "2rem"),
        "3xl": scaledFont("1.875rem", "2.25rem"),
        "4xl": scaledFont("2.25rem", "2.5rem"),
      },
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
