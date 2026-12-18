import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const [workouts, exercises, products, nutrition, goals, templates] = await db.$transaction([
    db.workout.findMany({
      omit: { userId: true },
      include: { exercises: { include: { sets: true } } },
    }),
    db.exerciseCatalog.findMany(),
    db.foodProduct.findMany(),
    db.foodEntry.findMany(),
    db.nutritionGoal.findUnique({ where: { id: "default" } }),
    db.workoutTemplate.findMany(),
  ]);
  const exportedAt = new Date().toISOString();
  return NextResponse.json({ version: 1, exportedAt, workouts, exercises, products, nutrition, goals, templates }, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="workout-diary-${exportedAt.slice(0, 10)}.json"`,
    },
  });
}
