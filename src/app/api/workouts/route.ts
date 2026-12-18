import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseWorkout, serializeWorkout, workoutDetails } from "@/lib/workoutInput";

export async function POST(request: Request) {
  const input = parseWorkout(await request.json().catch(() => null));
  if (!input.data) return NextResponse.json({ error: input.error }, { status: 400 });
  const { data, items, names } = input;
  const workout = await db.$transaction(async tx => {
    for (const name of names) {
      await tx.exerciseCatalog.upsert({ where: { name }, update: {}, create: { name, muscle: "Другое" } });
    }
    return tx.workout.create({ data: { ...data, exercises: { create: items } }, include: workoutDetails });
  });
  return NextResponse.json({ workout: serializeWorkout(workout) });
}
