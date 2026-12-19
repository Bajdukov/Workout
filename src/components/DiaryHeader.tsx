import Link from "next/link";
import type { ReactNode } from "react";
import AppearanceSettings from "./AppearanceSettings";

const links = [{ href: "/dashboard", title: "Тренировки" }, { href: "/nutrition", title: "Питание" }];

export default function DiaryHeader({ title, page, children, onNavigate }: { title: string; page: string; children?: ReactNode; onNavigate?: () => boolean }) {
  return <header className="diary-header border-b border-slate-200 bg-white">
    <div className="page-container mx-auto flex max-w-6xl flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-5">
      <div className="flex min-w-0 items-center justify-between gap-3 sm:contents">
        <div className="flex min-w-0 items-center gap-3 sm:order-1">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-forest bg-mint text-forest">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12M3 12h3M18 12h3" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-forest">Тренируюсь</p>
            <h1 className="mt-0.5 break-words text-xl font-black sm:text-2xl">{title}</h1>
          </div>
        </div>
        <div className="shrink-0 sm:order-3 sm:ml-2"><AppearanceSettings /></div>
      </div>
      <nav aria-label="Разделы дневника" className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 sm:order-2 sm:ml-auto sm:flex sm:flex-wrap sm:justify-end">
        {links.map(({ href, title }) => <Link key={href} href={href} aria-current={page === href ? "page" : undefined}
          onNavigate={event => { if (page !== href && onNavigate && !onNavigate()) event.preventDefault(); }}
          className={`inline-flex min-h-11 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-bold transition-colors ${page === href ? "border-transparent bg-mint text-forest" : "border-transparent text-muted"}`}>{title}</Link>)}
        {children}
      </nav>
    </div>
  </header>;
}
