import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { record } from "@/lib/validation";
import { restoreWriteError } from "@/lib/restoreResponse";
import { parseWorkout, parseWorkoutRestore, serializeWorkout, workoutDetails } from "@/lib/workoutInput";

export async function POST(request: Request) {
  const body = record(await request.json().catch(() => null));
  const input = parseWorkout(body);
  if (!input.data) return NextResponse.json({ error: input.error }, { status: 400 });
  const { data, items, names } = input;

  if (body?.restore === true) {
    const restore = parseWorkoutRestore(body);
    if (!restore || restore.exercises.length !== items.length || restore.exercises.some((exercise, index) => exercise.setIds.length !== items[index].sets.create.length)) {
      return NextResponse.json({ error: "Укажи корректный снимок тренировки для восстановления." }, { status: 400 });
    }
    try {
      const workout = await db.workout.create({
        data: {
          id: restore.id,
          ...data,
          status: restore.status,
          userId: restore.userId,
          createdAt: restore.createdAt,
          exercises: {
            create: items.map((item, exerciseIndex) => ({
              id: restore.exercises[exerciseIndex].id,
              name: item.name,
              order: item.order,
              sets: {
                create: item.sets.create.map((set, setIndex) => ({
                  id: restore.exercises[exerciseIndex].setIds[setIndex],
                  ...set,
                })),
              },
            })),
          },
        },
        include: workoutDetails,
      });
      return NextResponse.json({ workout: serializeWorkout(workout) }, { status: 201 });
    } catch (error) {
      const response = restoreWriteError(error);
      if (response) return response;
      throw error;
    }
  }

  const workout = await db.$transaction(async tx => {
    for (const name of names) {
      await tx.exerciseCatalog.upsert({ where: { name }, update: {}, create: { name, muscle: "Другое" } });
    }
    return tx.workout.create({ data: { ...data, exercises: { create: items } }, include: workoutDetails });
  });
  return NextResponse.json({ workout: serializeWorkout(workout) });
}
