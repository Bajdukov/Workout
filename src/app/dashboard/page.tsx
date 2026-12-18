import { db } from "@/lib/db";
import Dashboard from "@/components/Dashboard";
import { serializeWorkout, workoutDetails } from "@/lib/workoutInput";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const workouts = await db.workout.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: workoutDetails,
  });
  const exercises = await db.exerciseCatalog.findMany({ orderBy: [{ muscle: "asc" }, { name: "asc" }] });
  const templates = await db.workoutTemplate.findMany({ orderBy: { createdAt: "desc" } });
  return <Dashboard initialWorkouts={workouts.map(w => ({ ...serializeWorkout(w), createdAt: w.createdAt.toISOString() }))} initialCatalog={exercises.map(({ id, name, muscle }) => ({ id, name, muscle }))} initialTemplates={templates.map(({ id, title, exercises }) => ({ id, title, exercises: exercises as { name: string; sets: { weight: number; reps: number }[] }[] }))} />;
}
