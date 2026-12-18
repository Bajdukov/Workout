import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await db.exerciseCatalog.deleteMany({ where: { id } });
  if (result.count === 0) return NextResponse.json({ error: "Упражнение не найдено." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
