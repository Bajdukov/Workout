"use client";

import { useEffect, useState } from "react";
import { NUTRIENTS, type Totals } from "@/lib/nutrition";
import { parseDay } from "@/lib/dates";

type Summary = { from: string; through: string; totals: Totals; loggedDays: number };

export default function NutritionSummary({ date, revision }: { date: string; revision: number }) {
  const [period, setPeriod] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setSummary(null);
    setError(false);
    if (!period || !parseDay(date)) return;
    const request = new AbortController();
    fetch(`/api/nutrition?date=${date}&days=${period}`, { signal: request.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!request.signal.aborted) setSummary(result);
      })
      .catch(() => { if (!request.signal.aborted) setError(true); });
    return () => request.abort();
  }, [date, period, revision, retry]);

  return <section className="mt-6 rounded-2xl bg-white p-4 shadow-card">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-black">Статистика питания</h2>
      <select aria-label="Период статистики питания" value={period} onChange={event => setPeriod(event.target.value)} className="min-h-11 rounded-xl border border-slate-200 p-2 text-base">
        <option value="">Выбери период</option><option value="7">7 дней</option><option value="30">30 дней</option>
      </select>
    </div>
    {error && <div className="alert-error mt-3 rounded-xl p-3 text-sm"><p role="alert">Не удалось загрузить статистику.</p><button type="button" onClick={() => setRetry(current => current + 1)} className="mt-2 min-h-11 rounded-lg px-2 text-sm font-bold">Повторить</button></div>}
    {period && !error && !summary && <p role="status" className="mt-3 text-sm text-muted">{date ? "Загрузка…" : "Выбери дату дневника."}</p>}
    {summary && <div className="mt-3">
      <p className="text-sm text-muted">{parseDay(summary.from)?.toLocaleDateString("ru-RU")} — {parseDay(summary.through)?.toLocaleDateString("ru-RU")} · записано дней: {summary.loggedDays} из {period}</p>
      {summary.loggedDays > 0 && <>
        <p className="mt-2 text-sm text-muted">Среднее за дни с записями:</p>
        <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {NUTRIENTS.map(({ key, label, unit }) => <div key={key} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-bold">{(summary.totals[key] / summary.loggedDays).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} {unit}</dd></div>)}
        </dl>
      </>}
    </div>}
  </section>;
}
