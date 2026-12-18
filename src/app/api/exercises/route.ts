import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DEFAULT_EXERCISES } from "@/lib/exerciseCatalog";

export async function GET() {
  let exercises = await db.exerciseCatalog.findMany({ orderBy: [{ muscle: "asc" }, { name: "asc" }] });
  if (exercises.length === 0) {
    await db.exerciseCatalog.createMany({ data: DEFAULT_EXERCISES.map(([name, muscle]) => ({ name, muscle })) });
    exercises = await db.exerciseCatalog.findMany({ orderBy: [{ muscle: "asc" }, { name: "asc" }] });
  }
  return NextResponse.json({ exercises });
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = String(body.name || "").trim().slice(0, 100);
  const muscle = String(body.muscle || "Другое").trim().slice(0, 40);
  if (name.length < 2) return NextResponse.json({ error: "Название упражнения должно содержать минимум 2 символа." }, { status: 400 });
  const exercise = await db.exerciseCatalog.upsert({ where: { name }, update: { muscle }, create: { name, muscle } });
  return NextResponse.json({ exercise });
}
