import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const template = await db.$transaction(async tx => {
    const snapshot = await tx.workoutTemplate.findUnique({ where: { id } });
    if (!snapshot) return null;
    await tx.workoutTemplate.delete({ where: { id } });
    return snapshot;
  });
  if (!template) return NextResponse.json({ error: "Шаблон не найден." }, { status: 404 });
  return NextResponse.json({ ok: true, template });
}
