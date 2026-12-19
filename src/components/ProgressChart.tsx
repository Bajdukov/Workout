"use client";

import { Dot, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useState } from "react";
import { dayKey, parseDay, shiftDay } from "@/lib/dates";
import { isWorkoutPhase, WORKOUT_PHASE_KEYS, WORKOUT_PHASES } from "@/lib/workoutPhases";
import type { WorkoutPhase } from "@prisma/client";

const DEFAULT_COLOR = "var(--chart-accent)";
type ProgressPoint = { day: string; value: number; color: string };
type ProgressDot = { cx?: number; cy?: number; payload?: ProgressPoint };

type ChartWorkout = {
  day: string;
  phase: WorkoutPhase | null;
  exercises: { name: string; sets: { weight: number; reps: number }[] }[];
};

export default function ProgressChart({ workouts }: { workouts: ChartWorkout[] }) {
  const [period, setPeriod] = useState("30");
  const [exercise, setExercise] = useState("");
  const [phaseFilter, setPhaseFilter] = useState<WorkoutPhase | "">("");

  const exercises = [...new Set(workouts.flatMap(workout => workout.exercises.map(item => item.name)))].sort((a, b) => a.localeCompare(b, "ru"));
  const selected = exercises.includes(exercise) ? exercise : "";
  const today = dayKey();
  const firstDay = period === "all" ? "" : shiftDay(today, 1 - Number(period));
  const daily = new Map<string, { value: number; phases: Set<WorkoutPhase | null> }>();
  for (const workout of workouts) {
    if (firstDay && (workout.day < firstDay || workout.day > today)) continue;
    if (phaseFilter && workout.phase !== phaseFilter) continue;
    const sets = workout.exercises.filter(item => !selected || item.name === selected).flatMap(item => item.sets);
    if (!sets.length) continue;
    const previous = daily.get(workout.day);
    const phases = previous?.phases ?? new Set<WorkoutPhase | null>();
    const value = selected
      ? sets.reduce((maximum, set) => Math.max(maximum, set.weight), previous?.value ?? 0)
      : sets.reduce((volume, set) => volume + set.weight * set.reps, previous?.value ?? 0);
    phases.add(workout.phase);
    daily.set(workout.day, { value, phases });
  }
  const data: ProgressPoint[] = [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([day, { value, phases }]) => {
    const phase = phases.size === 1 ? phases.values().next().value : null;
    return { day, value, color: phase ? WORKOUT_PHASES[phase].color : DEFAULT_COLOR };
  });
  const label = selected ? "Максимальный вес" : "Тренировочный объём";
  const unit = selected ? "кг" : "кг × повт.";

  return <>
    <div className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="grid min-w-0 gap-1 text-sm">Упражнение<select value={selected} onChange={event => setExercise(event.target.value)} className="min-h-11 min-w-0 rounded-xl border border-slate-200 p-2 text-base sm:text-sm"><option value="">Все упражнения</option>{exercises.map(name => <option key={name}>{name}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-sm">Период<select value={period} onChange={event => setPeriod(event.target.value)} className="min-h-11 min-w-0 rounded-xl border border-slate-200 p-2 text-base sm:text-sm"><option value="7">Последние 7 дней</option><option value="30">Последние 30 дней</option><option value="90">Последние 90 дней</option><option value="all">Всё время</option></select></label>
      <label className="grid min-w-0 gap-1 text-sm sm:col-span-2 lg:col-span-1">
        Фаза цикла
        <select value={phaseFilter} onChange={event => {
          const value = event.currentTarget.value;
          setPhaseFilter(isWorkoutPhase(value) ? value : "");
        }} className="min-h-11 min-w-0 rounded-xl border border-slate-200 p-2 text-base sm:text-sm">
          <option value="">Все фазы</option>
          {WORKOUT_PHASE_KEYS.map(key => <option key={key} value={key}>{WORKOUT_PHASES[key].label} неделя</option>)}
        </select>
      </label>
    </div>
    {data.length > 0 && <ul aria-label="Фазы тренировок" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {WORKOUT_PHASE_KEYS.map(key => <li key={key} className="flex items-center gap-2">
        <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: WORKOUT_PHASES[key].color }} />
        {WORKOUT_PHASES[key].label}
      </li>)}
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: DEFAULT_COLOR }} />
        Без отметки или разные фазы за день
      </li>
    </ul>}
    <p className="mb-3 text-sm text-muted">{label} за день, {unit}</p>
    {data.length === 0 ? <p className="rounded-xl bg-slate-50 p-5 text-sm text-muted">{phaseFilter ? "За выбранный период тренировок с этой фазой нет." : "За выбранный период данных нет."}</p> : <div className="h-64 w-full overflow-hidden rounded-xl">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} accessibilityLayer margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="day" tickFormatter={day => parseDay(day)?.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) ?? day} axisLine={false} tickLine={false} minTickGap={24} tickMargin={8} tick={{ fill: "var(--chart-tick)", fontSize: "calc(12px * var(--text-scale))" }} />
        <YAxis width={44} axisLine={false} tickLine={false} tick={{ fill: "var(--chart-tick)", fontSize: "calc(12px * var(--text-scale))" }} />
        <Tooltip
          wrapperStyle={{ maxWidth: "calc(100% - 3.5rem)", whiteSpace: "normal" }}
          contentStyle={{ background: "var(--tooltip-bg)", border: "1px solid var(--tooltip-border)", borderRadius: 12, color: "var(--text-primary)", maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere", boxShadow: "0 12px 32px rgba(0,0,0,.18)" }}
          labelFormatter={day => {
            const point = daily.get(day);
            if (!point) return day;
            const labels = [...point.phases].map(phase => phase ? `${WORKOUT_PHASES[phase].label} неделя` : "Без отметки");
            const formattedDay = parseDay(day)?.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" }) ?? day;
            return `${formattedDay} · ${labels.join(", ")}`;
          }}
          formatter={value => [`${Number(value).toLocaleString("ru-RU")} ${unit}`, label]}
        />
        <Line
          type="linear"
          dataKey="value"
          stroke={DEFAULT_COLOR}
          strokeWidth={3}
          dot={({ cx, cy, payload }: ProgressDot) => (
            <Dot key={payload?.day} cx={cx} cy={cy} r={data.length <= 30 ? 4 : 2.5} fill={payload?.color ?? DEFAULT_COLOR} />
          )}
          activeDot={({ cx, cy, payload }: ProgressDot) => (
            <Dot cx={cx} cy={cy} r={6} fill={payload?.color ?? DEFAULT_COLOR} />
          )}
        />
      </LineChart>
    </ResponsiveContainer>
    </div>}
    {data.length > 0 && <ul className="sr-only" aria-label="Значения графика по дням">
      {data.map(point => <li key={point.day}>{parseDay(point.day)?.toLocaleDateString("ru-RU") ?? point.day}: {point.value.toLocaleString("ru-RU")} {unit}</li>)}
    </ul>}
  </>;
}
