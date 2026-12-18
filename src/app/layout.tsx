import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Тренируюсь — дневник тренировок", description: "Личный дневник тренировок" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b0e13" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body className="dark-theme">{children}</body></html>;
}
