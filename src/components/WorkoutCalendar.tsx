"use client";

import { useState } from "react";
import { dayKey, parseDay } from "@/lib/dates";
import { WORKOUT_PHASE_KEYS, WORKOUT_PHASES } from "@/lib/workoutPhases";
import type { WorkoutPhase } from "@prisma/client";

const MARKERS = [
  ...WORKOUT_PHASE_KEYS.map(phase => ({ phase, ...WORKOUT_PHASES[phase] })),
  { phase: null, label: "Без отметки", color: "#9aa3b2" },
];

const PHASE_ICONS = {
  // Skull with cutouts for the eyes and between the teeth.
  heavy: "M12 2a9 9 0 0 0-5 16.5V22h3v-3h1v3h2v-3h1v3h3v-3.5A9 9 0 0 0 12 2ZM6 11a2.25 2.25 0 1 1 4.5 0 2.25 2.25 0 0 1-4.5 0Zm7.5 0a2.25 2.25 0 1 1 4.5 0 2.25 2.25 0 0 1-4.5 0Z",
  light: "M21.5 2c-4.5 2-9 .7-13.2 4.5C4.8 9.7 4.4 14 6 17l-3.5 3.5L4 22l3.5-3.5c4 2.3 8.6.6 11.2-2.7C21.7 12 22 6.7 21.5 2ZM8 16l8-8 1.4 1.4-8 8L8 16Z",
  medium: "M14.5 1 4 14h7l-1.5 9L20 10h-7l1.5-9Z",
} satisfies Record<WorkoutPhase, string>;

function PhaseMarker({ marker }: { marker: (typeof MARKERS)[number] }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill={marker.color} className="h-3 w-3 shrink-0 sm:h-4 sm:w-4">
    {marker.phase
      ? <path fillRule="evenodd" d={PHASE_ICONS[marker.phase]} />
      : <circle cx="12" cy="12" r="4" />}
  </svg>;
}

export default function WorkoutCalendar({ workouts, selected, onSelect }: {
  workouts: { day: string; phase: WorkoutPhase | null }[];
  selected: string;
  onSelect: (date: string) => void;
}) {
  const [month, setMonth] = useState(() => dayKey().slice(0, 7));
  const firstDay = parseDay(`${month}-01`, 12)!;
  const leading = (firstDay.getDay() + 6) % 7;
  const end = new Date(firstDay);
  end.setMonth(end.getMonth() + 1, 0);
  const workoutsByDay = new Map<string, { count: number; phases: Set<WorkoutPhase | null> }>();
  for (const { day, phase } of workouts) {
    const entry = workoutsByDay.get(day) ?? { count: 0, phases: new Set<WorkoutPhase | null>() };
    entry.count += 1;
    entry.phases.add(phase);
    workoutsByDay.set(day, entry);
  }
  const today = dayKey();

  function move(change: number) {
    const next = new Date(firstDay);
    next.setMonth(next.getMonth() + change);
    setMonth(dayKey(next).slice(0, 7));
  }

  return <section aria-labelledby="workout-calendar-title" className="min-w-0 rounded-2xl bg-white p-3 shadow-card sm:p-5 lg:h-full">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="workout-calendar-title" className="font-black">Календарь</h2>
      <button type="button" onClick={() => { setMonth(today.slice(0, 7)); onSelect(today); }} className="min-h-11 rounded-lg px-3 py-2 text-sm font-bold text-forest">Сегодня</button>
    </div>
    <div className="my-3 grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2">
      <button type="button" aria-label="Предыдущий месяц" onClick={() => move(-1)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 px-3 py-2"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m15 18-6-6 6-6" /></svg></button>
      <p aria-live="polite" className="min-w-0 text-center text-sm font-bold capitalize">{firstDay.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}</p>
      <button type="button" aria-label="Следующий месяц" onClick={() => move(1)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 px-3 py-2"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m9 18 6-6-6-6" /></svg></button>
    </div>
    <div className="grid grid-cols-7 gap-1">
      {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(day => <span key={day} className="py-1 text-center text-xs text-muted">{day}</span>)}
      {Array.from({ length: leading }, (_, index) => <span key={`blank-${index}`} />)}
      {Array.from({ length: end.getDate() }, (_, index) => {
        const key = `${month}-${String(index + 1).padStart(2, "0")}`;
        const entry = workoutsByDay.get(key);
        const markers = MARKERS.filter(marker => entry?.phases.has(marker.phase));
        const phaseLabels = markers.map(marker => marker.label).join(", ");
        const isToday = today === key;
        return <button key={key} type="button" aria-pressed={selected === key} aria-current={isToday ? "date" : undefined}
          aria-label={`${key}; тренировок: ${entry?.count ?? 0}${phaseLabels ? `; ${phaseLabels}` : ""}`} onClick={() => onSelect(selected === key ? "" : key)}
          className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0 py-1 text-sm ${selected === key ? "border-forest bg-mint" : "border-transparent"} ${isToday ? "ring-1 ring-inset ring-[var(--chart-accent)]" : ""} ${isToday || entry ? "font-bold text-forest" : ""}`}>
          {index + 1}
          <span className="flex w-full flex-wrap justify-center gap-0.5">
            {markers.map(marker => <PhaseMarker key={marker.label} marker={marker} />)}
          </span>
        </button>;
      })}
    </div>
    <ul aria-label="Обозначения фаз" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {MARKERS.map(marker => <li key={marker.label} className="flex items-center gap-1.5">
        <PhaseMarker marker={marker} />
        {marker.label}
      </li>)}
    </ul>
    {selected && <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm"><span>{parseDay(selected)?.toLocaleDateString("ru-RU")} · записей: {workoutsByDay.get(selected)?.count ?? 0}</span><button type="button" onClick={() => onSelect("")} className="min-h-11 rounded-lg px-2 font-bold text-forest">Показать все</button></div>}
  </section>;
}
