import type { WorkoutPhase } from "@prisma/client";

export const WORKOUT_PHASES = {
  heavy: { label: "Тяжёлая", color: "var(--phase-heavy)" },
  light: { label: "Лёгкая", color: "var(--phase-light)" },
  medium: { label: "Средняя", color: "var(--phase-medium)" },
} satisfies Record<WorkoutPhase, { label: string; color: string }>;

export const WORKOUT_PHASE_KEYS = Object.keys(WORKOUT_PHASES) as WorkoutPhase[];

export function isWorkoutPhase(value: unknown): value is WorkoutPhase {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(WORKOUT_PHASES, value);
}
