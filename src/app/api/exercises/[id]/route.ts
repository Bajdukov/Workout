import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exercise = await db.$transaction(async tx => {
    const snapshot = await tx.exerciseCatalog.findUnique({ where: { id } });
    if (!snapshot) return null;
    await tx.exerciseCatalog.delete({ where: { id } });
    return snapshot;
  });
  if (!exercise) return NextResponse.json({ error: "Упражнение не найдено." }, { status: 404 });
  return NextResponse.json({ ok: true, exercise });
}
