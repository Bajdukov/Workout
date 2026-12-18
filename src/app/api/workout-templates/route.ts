import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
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
