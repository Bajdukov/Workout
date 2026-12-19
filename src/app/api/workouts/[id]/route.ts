import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseWorkout, serializeWorkout, workoutDetails } from "@/lib/workoutInput";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const input = parseWorkout(await request.json().catch(() => null));
  if (!input.data) return NextResponse.json({ error: input.error }, { status: 400 });
  try {
    const { data, items, names } = input;
    const workout = await db.$transaction(async tx => {
      const updated = await tx.workout.update({
        where: { id },
        data: { ...data, exercises: { deleteMany: {}, create: items } },
        include: workoutDetails,
      });
      for (const name of names) {
        await tx.exerciseCatalog.upsert({ where: { name }, update: {}, create: { name, muscle: "Другое" } });
      }
      return updated;
    });
    return NextResponse.json({ workout: serializeWorkout(workout) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Тренировка не найдена." }, { status: 404 });
    }
    throw error;
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workout = await db.$transaction(async tx => {
    const snapshot = await tx.workout.findUnique({ where: { id }, include: workoutDetails });
    if (!snapshot) return null;
    await tx.workout.delete({ where: { id } });
    return snapshot;
  });
  if (!workout) return NextResponse.json({ error: "Тренировка не найдена" }, { status: 404 });
  return NextResponse.json({ ok: true, workout: serializeWorkout(workout) });
}
