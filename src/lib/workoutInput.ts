import { dayKey, parseDay } from "./dates";
import { finiteNumber, idString, jsonDate, record } from "./validation";
import { isWorkoutPhase } from "./workoutPhases";

export const workoutDetails = {
  exercises: { include: { sets: { orderBy: { setNumber: "asc" } } }, orderBy: { order: "asc" } },
} as const;

export function serializeWorkout<T extends { date: Date }>(workout: T) {
  return { ...workout, date: workout.date.toISOString(), day: dayKey(workout.date) };
}

export function parseWorkout(value: unknown) {
  const body = record(value);
  const date = parseDay(body?.date, 12);
  if (!date) return { error: "Укажи корректную дату тренировки." };
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 80) : "";
  if (!title) return { error: "Укажи название тренировки." };
  const phase = body?.phase;
  if (phase != null && !isWorkoutPhase(phase)) return { error: "Выбери корректную фазу тренировки." };
  const exercises = body?.exercises;
  if (!Array.isArray(exercises) || exercises.length < 1 || exercises.length > 20) {
    return { error: "Добавь от 1 до 20 упражнений." };
  }
  const items = [];
  for (const [order, value] of exercises.entries()) {
    const exercise = record(value);
    const name = typeof exercise?.name === "string" ? exercise.name.trim().slice(0, 100) : "";
    if (!name) return { error: "У каждого упражнения должно быть название." };
    if (!Array.isArray(exercise?.sets) || exercise.sets.length < 1 || exercise.sets.length > 30) {
      return { error: "Добавь от 1 до 30 подходов на упражнение." };
    }
    const sets = [];
    for (const [index, value] of exercise.sets.entries()) {
      const set = record(value);
      const weight = finiteNumber(set?.weight);
      const reps = finiteNumber(set?.reps);
      if (!(weight >= 0) || !Number.isInteger(reps) || reps < 1 || reps > 2147483647) {
        return { error: "Укажи неотрицательный вес и целое число повторений от 1." };
      }
      sets.push({ setNumber: index + 1, weight, reps });
    }
    items.push({ name, order, sets: { create: sets } });
  }
  const notes = typeof body?.notes === "string" ? body.notes.trim().slice(0, 2000) || null : undefined;
  return { data: { date, title, notes, phase }, items, names: [...new Set(items.map(item => item.name))] };
}

export function parseWorkoutRestore(value: unknown) {
  const body = record(value);
  const id = idString(body?.id);
  const createdAt = jsonDate(body?.createdAt);
  const rawStatus = body?.status;
  const status = rawStatus === undefined ? "completed" : typeof rawStatus === "string" ? rawStatus.trim().slice(0, 40) : "";
  const userId = body?.userId == null ? null : idString(body.userId);
  if (!id || !createdAt || !status || (body?.userId != null && !userId) || !Array.isArray(body?.exercises)) return null;

  const exercises: { id: string; setIds: string[] }[] = [];
  for (const value of body.exercises) {
    const exercise = record(value);
    const exerciseId = idString(exercise?.id);
    if (!exerciseId || !Array.isArray(exercise?.sets)) return null;
    const setIds: string[] = [];
    for (const value of exercise.sets) {
      const setId = idString(record(value)?.id);
      if (!setId) return null;
      setIds.push(setId);
    }
    exercises.push({ id: exerciseId, setIds });
  }
  return { id, createdAt, status, userId, exercises };
}
