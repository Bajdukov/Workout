import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { parseDay } from "@/lib/dates";
import { MEALS } from "@/lib/nutrition";
import { finiteNumber, record } from "@/lib/validation";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = record(await request.json().catch(() => null));
  const start = parseDay(body?.date);
  if (!body || !start) return NextResponse.json({ error: "Укажи корректную дату." }, { status: 400 });

  const grams = finiteNumber(body.grams);
  if (!(grams > 0)) return NextResponse.json({ error: "Количество грамм должно быть больше нуля." }, { status: 400 });

  if (!MEALS.some(item => item === body.meal)) {
    return NextResponse.json({ error: "Выбери приём пищи." }, { status: 400 });
  }
  try {
    const entry = await db.foodEntry.update({ where: { id }, data: { date: start, meal: String(body.meal), grams } });
    return NextResponse.json({ entry });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }
    throw error;
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = await db.$transaction(async tx => {
    const snapshot = await tx.foodEntry.findUnique({ where: { id } });
    if (!snapshot) return null;
    await tx.foodEntry.delete({ where: { id } });
    return snapshot;
  });
  if (!entry) return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
  return NextResponse.json({ ok: true, entry });
}
