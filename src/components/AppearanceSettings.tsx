"use client";

import { useEffect, useRef, useState } from "react";

const THEMES = [{ value: "dark", label: "Тёмная" }, { value: "light", label: "Светлая" }, { value: "system", label: "Системная" }] as const;
const TEXT_SIZES = [{ value: "medium", label: "Обычный" }, { value: "large", label: "Крупный" }, { value: "xlarge", label: "Очень крупный" }] as const;
type Theme = (typeof THEMES)[number]["value"];
type TextSize = (typeof TEXT_SIZES)[number]["value"];
const THEME_KEY = "workout-diary:theme";
const TEXT_SIZE_KEY = "workout-diary:text-size";

const isTheme = (value: unknown): value is Theme => THEMES.some(item => item.value === value);
const isTextSize = (value: unknown): value is TextSize => TEXT_SIZES.some(item => item.value === value);

function applyAppearance(theme: Theme, textSize: TextSize) {
  const root = document.documentElement;
  const resolved = theme === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
  root.classList.toggle("dark-theme", resolved === "dark");
  root.dataset.theme = theme;
  root.dataset.textSize = textSize;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0b0e13" : "#f4f6fb");
}

export default function AppearanceSettings() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [textSize, setTextSize] = useState<TextSize>("medium");
  const [ready, setReady] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const initialTheme = isTheme(root.dataset.theme) ? root.dataset.theme : "dark";
    const initialTextSize = isTextSize(root.dataset.textSize) ? root.dataset.textSize : "medium";
    setTheme(initialTheme);
    setTextSize(initialTextSize);
    applyAppearance(initialTheme, initialTextSize);
    setReady(true);

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const followSystem = () => {
      if (root.dataset.theme !== "system") return;
      const currentSize = isTextSize(root.dataset.textSize) ? root.dataset.textSize : "medium";
      applyAppearance("system", currentSize);
    };
    media.addEventListener("change", followSystem);
    return () => media.removeEventListener("change", followSystem);
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyAppearance(theme, textSize);
    try {
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(TEXT_SIZE_KEY, textSize);
    } catch { /* Настройки продолжат работать до перезагрузки страницы. */ }
  }, [ready, theme, textSize]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (details.current?.open && !details.current.contains(event.target as Node)) details.current.open = false;
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !details.current?.open) return;
      details.current.open = false;
      details.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, []);

  function close() {
    if (!details.current) return;
    details.current.open = false;
    details.current.querySelector("summary")?.focus();
  }

  return <details ref={details} className="appearance-settings relative shrink-0">
    <summary aria-label="Настройки вида" title="Тема и размер текста" className="appearance-summary inline-flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-forest [&::-webkit-details-marker]:hidden">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-5 w-5">
        <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />
      </svg>
    </summary>
    <div role="group" aria-label="Настройки вида" className="appearance-panel absolute right-0 top-[calc(100%+0.5rem)] z-50 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-black">Вид интерфейса</h2>
        <button type="button" onClick={close} aria-label="Закрыть настройки вида" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-xl text-muted">×</button>
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-bold text-muted">Тема</legend>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map(item => <button key={item.value} type="button" aria-pressed={theme === item.value} onClick={() => setTheme(item.value)} className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-bold ${theme === item.value ? "border-forest bg-mint text-forest" : "border-slate-200 text-muted"}`}>{item.label}</button>)}
        </div>
      </fieldset>
      <fieldset className="mt-4 min-w-0">
        <legend className="mb-2 text-sm font-bold text-muted">Размер текста</legend>
        <div className="grid grid-cols-3 gap-2">
          {TEXT_SIZES.map(item => <button key={item.value} type="button" aria-pressed={textSize === item.value} onClick={() => setTextSize(item.value)} className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-bold ${textSize === item.value ? "border-forest bg-mint text-forest" : "border-slate-200 text-muted"}`}>{item.label}</button>)}
        </div>
      </fieldset>
      <p className="mt-3 text-xs leading-relaxed text-muted">Настройки сохранятся в этом браузере.</p>
    </div>
  </details>;
}
