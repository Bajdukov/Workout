import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Тренируюсь — дневник тренировок", description: "Личный дневник тренировок" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b0e13" };

const appearanceInit = `(function(){try{
var theme=localStorage.getItem("workout-diary:theme")||"dark";
if(["dark","light","system"].indexOf(theme)===-1)theme="dark";
var size=localStorage.getItem("workout-diary:text-size")||"medium";
if(["medium","large","xlarge"].indexOf(size)===-1)size="medium";
var resolved=theme==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):theme;
document.documentElement.classList.toggle("dark-theme",resolved==="dark");
document.documentElement.dataset.theme=theme;
document.documentElement.dataset.textSize=size;
}catch(error){document.documentElement.classList.add("dark-theme");}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru" className="dark-theme" data-theme="dark" data-text-size="medium" suppressHydrationWarning>
    <head><script id="appearance-init" dangerouslySetInnerHTML={{ __html: appearanceInit }} /></head>
    <body>{children}</body>
  </html>;
}
