import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { restoreWriteError } from "@/lib/restoreResponse";
import { idString, jsonDate, record } from "@/lib/validation";
import { parseWorkout } from "@/lib/workoutInput";

export async function POST(request: Request) {
  const body = record(await request.json().catch(() => null));
  if (body?.restore === true) {
    // Общий валидатор проверяет название и упражнения; служебная дата не сохраняется.
    const input = parseWorkout({ title: body.title, date: "2000-01-01", notes: "", phase: null, exercises: body.exercises });
    const id = idString(body.id);
    const createdAt = jsonDate(body.createdAt);
    if (!input.data || !id || !createdAt) return NextResponse.json({ error: input.error || "Укажи корректный снимок шаблона." }, { status: 400 });
    try {
      const template = await db.workoutTemplate.create({
        data: {
          id,
          createdAt,
          title: input.data.title,
          exercises: input.items.map(item => ({
            name: item.name,
            sets: item.sets.create.map(set => ({ weight: set.weight, reps: set.reps })),
          })),
        },
      });
      return NextResponse.json({ template }, { status: 201 });
    } catch (error) {
      const response = restoreWriteError(error);
      if (response) return response;
      throw error;
    }
  }
  if (typeof body?.workoutId !== "string") {
    return NextResponse.json({ error: "Выбери тренировку для шаблона." }, { status: 400 });
  }
  const workout = await db.workout.findUnique({
    where: { id: body.workoutId },
    select: {
      title: true,
      exercises: {
        orderBy: { order: "asc" },
        select: { name: true, sets: { orderBy: { setNumber: "asc" }, select: { weight: true, reps: true } } },
      },
    },
  });
  if (!workout) return NextResponse.json({ error: "Тренировка не найдена." }, { status: 404 });
  const template = await db.workoutTemplate.create({ data: workout });
  return NextResponse.json({ template }, { status: 201 });
}
