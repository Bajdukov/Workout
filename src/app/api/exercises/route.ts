import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { restoreWriteError } from "@/lib/restoreResponse";
import { idString, jsonDate, record } from "@/lib/validation";

export async function GET() {
  const exercises = await db.exerciseCatalog.findMany({ orderBy: [{ muscle: "asc" }, { name: "asc" }] });
  return NextResponse.json({ exercises });
}

export async function POST(request: Request) {
  const body = record(await request.json().catch(() => null));
  if (!body) return NextResponse.json({ error: "Укажи данные упражнения." }, { status: 400 });
  const name = String(body.name || "").trim().slice(0, 100);
  const muscle = String(body.muscle || "Другое").trim().slice(0, 40);
  if (name.length < 2) return NextResponse.json({ error: "Название упражнения должно содержать минимум 2 символа." }, { status: 400 });

  if (body.restore === true) {
    const id = idString(body.id);
    const createdAt = jsonDate(body.createdAt);
    if (!id || !createdAt) return NextResponse.json({ error: "Укажи корректный снимок упражнения." }, { status: 400 });
    try {
      const exercise = await db.exerciseCatalog.create({ data: { id, createdAt, name, muscle } });
      return NextResponse.json({ exercise }, { status: 201 });
    } catch (error) {
      const response = restoreWriteError(error);
      if (response) return response;
      throw error;
    }
  }

  const exercise = await db.exerciseCatalog.upsert({ where: { name }, update: { muscle }, create: { name, muscle } });
  return NextResponse.json({ exercise });
}
