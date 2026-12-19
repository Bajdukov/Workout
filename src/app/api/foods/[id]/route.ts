import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { finiteNumber, record } from "@/lib/validation";
import { mapFoodProduct, mapFoodProductSnapshot } from "@/lib/food";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = record(await request.json().catch(() => null));
  if (!body) return NextResponse.json({ error: "Укажи данные продукта." }, { status: 400 });
  const name = String(body.name || "").trim();
  if (name.length < 2) return NextResponse.json({ error: "Укажи название продукта." }, { status: 400 });

  const fields = ["calories100g", "protein100g", "fat100g", "carbs100g"] as const;
  if (fields.some(field => !(finiteNumber(body[field]) >= 0))) {
    return NextResponse.json({ error: "Укажи калории и БЖУ неотрицательными числами. Для нулевого значения введи 0." }, { status: 400 });
  }

  const product = await db.foodProduct.findUnique({ where: { id } });
  if (!product) return NextResponse.json({ error: "Продукт не найден" }, { status: 404 });

  const updated = await db.foodProduct.update({
    where: { id },
    data: {
      name: name.slice(0, 150),
      brand: String(body.brand || "").trim().slice(0, 100) || null,
      calories100g: Number(body.calories100g),
      protein100g: Number(body.protein100g),
      fat100g: Number(body.fat100g),
      carbs100g: Number(body.carbs100g),
    },
  });

  return NextResponse.json({ product: mapFoodProduct(updated) });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await db.$transaction(async tx => {
    const snapshot = await tx.foodProduct.findUnique({ where: { id }, include: { entries: { select: { id: true } } } });
    if (!snapshot) return null;
    await tx.foodProduct.delete({ where: { id } });
    return snapshot;
  });
  if (!product) return NextResponse.json({ error: "Продукт не найден" }, { status: 404 });
  return NextResponse.json({ ok: true, product: mapFoodProductSnapshot(product), entryIds: product.entries.map(entry => entry.id) });
}
