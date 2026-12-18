"use client";

import { useEffect, useState } from "react";

export default function RestTimer() {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const running = deadline !== null && remaining > 0;

  useEffect(() => {
    if (deadline === null || !running) return;
    const timer = window.setInterval(() => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => window.clearInterval(timer);
  }, [deadline, running]);

  return <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm">
    <span className="font-bold">Отдых</span>
    {[60, 90, 120].map(seconds => <button key={seconds} type="button" className="rounded-lg border border-slate-200 px-2 py-1 text-forest" onClick={() => { setRemaining(seconds); setDeadline(Date.now() + seconds * 1000); }}>{seconds} с</button>)}
    {deadline !== null && <>
      <span role={remaining === 0 ? "status" : undefined}>{remaining > 0 ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}` : "Отдых завершён"}</span>
      <button type="button" onClick={() => setDeadline(null)} className="px-2 py-1 text-muted">{remaining > 0 ? "Стоп" : "Сбросить"}</button>
    </>}
  </div>;
}
