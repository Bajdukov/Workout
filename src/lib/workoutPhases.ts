import type { WorkoutPhase } from "@prisma/client";

export const WORKOUT_PHASES = {
  heavy: { label: "Тяжёлая", color: "#f45b9a" },
  light: { label: "Лёгкая", color: "#86efac" },
  medium: { label: "Средняя", color: "#f5a15d" },
} satisfies Record<WorkoutPhase, { label: string; color: string }>;

export const WORKOUT_PHASE_KEYS = Object.keys(WORKOUT_PHASES) as WorkoutPhase[];

export function isWorkoutPhase(value: unknown): value is WorkoutPhase {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(WORKOUT_PHASES, value);
}
