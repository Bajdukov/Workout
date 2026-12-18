import Link from "next/link";
import type { ReactNode } from "react";

const links = [{ href: "/dashboard", title: "Тренировки" }, { href: "/nutrition", title: "Питание" }];

export default function DiaryHeader({ title, page, children, onNavigate }: { title: string; page: string; children?: ReactNode; onNavigate?: () => boolean }) {
  return <header className="diary-header border-b border-slate-200 bg-white">
    <div className="page-container mx-auto flex max-w-6xl flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-forest">Тренируюсь</p>
        <h1 className="mt-1 text-xl font-black sm:text-2xl">{title}</h1>
      </div>
      <nav aria-label="Разделы дневника" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
        {links.map(({ href, title }) => <Link key={href} href={href} aria-current={page === href ? "page" : undefined}
          onNavigate={event => { if (page !== href && onNavigate && !onNavigate()) event.preventDefault(); }}
          className={`inline-flex min-h-11 items-center justify-center rounded-xl border border-forest px-2 py-2 text-center text-sm font-bold text-forest sm:px-3 ${page === href ? "bg-mint" : ""}`}>{title}</Link>)}
        {children}
      </nav>
    </div>
  </header>;
}
