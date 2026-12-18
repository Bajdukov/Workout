import Link from "next/link";
import type { ReactNode } from "react";

const links = [{ href: "/dashboard", title: "Тренировки" }, { href: "/nutrition", title: "Питание" }];

export default function DiaryHeader({ title, page, children, onNavigate }: { title: string; page: string; children?: ReactNode; onNavigate?: () => boolean }) {
  return <header className="border-b border-slate-200 bg-white">
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-forest">Тренируюсь</p>
        <h1 className="mt-1 text-xl font-black sm:text-2xl">{title}</h1>
      </div>
      <nav aria-label="Разделы дневника" className="flex flex-wrap gap-2">
        {links.map(({ href, title }) => <Link key={href} href={href} aria-current={page === href ? "page" : undefined}
          onNavigate={event => { if (page !== href && onNavigate && !onNavigate()) event.preventDefault(); }}
          className={`rounded-xl border border-forest px-3 py-2 text-sm font-bold text-forest ${page === href ? "bg-mint" : ""}`}>{title}</Link>)}
        {children}
      </nav>
    </div>
  </header>;
}
