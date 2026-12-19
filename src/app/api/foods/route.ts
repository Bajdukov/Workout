import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { mapFoodProduct, mapFoodProductSnapshot } from "@/lib/food";
import { restoreWriteError } from "@/lib/restoreResponse";
import { finiteNumber, idString, jsonDate, record } from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() || "";
  const all = await db.foodProduct.findMany({ orderBy: { name: "asc" } });
  const term = query.toLocaleLowerCase("ru-RU");
  const local = term ? all.filter(product => `${product.name} ${product.brand || ""}`.toLocaleLowerCase("ru-RU").includes(term)) : all;

  return NextResponse.json({ products: local.map(mapFoodProduct), source: "local" });
}

export async function POST(request: Request) {
  const body = record(await request.json().catch(() => null));
  if (!body) return NextResponse.json({ error: "Укажи данные продукта." }, { status: 400 });
  const name = String(body.name || "").trim();
  if (name.length < 2) return NextResponse.json({ error: "Укажи название продукта." }, { status: 400 });
  const fields = ["calories100g", "protein100g", "fat100g", "carbs100g"] as const;
  if (fields.some(field => !(finiteNumber(body[field]) >= 0))) {
    return NextResponse.json({ error: "Укажи калории и БЖУ неотрицательными числами. Если значение равно нулю, введи 0." }, { status: 400 });
  }

  const restoring = body.restore === true;
  let restore: { id: string; createdAt: Date; updatedAt: Date } | null = null;
  if (restoring) {
    const id = idString(body.id);
    const createdAt = jsonDate(body.createdAt);
    const updatedAt = jsonDate(body.updatedAt);
    if (!id || !createdAt || !updatedAt) return NextResponse.json({ error: "Укажи корректный снимок продукта." }, { status: 400 });
    restore = { id, createdAt, updatedAt };
  }
  const rawEntryIds = restoring ? body.entryIds ?? [] : [];
  if (!Array.isArray(rawEntryIds) || rawEntryIds.length > 10_000 || rawEntryIds.some(id => !idString(id))) {
    return NextResponse.json({ error: "Укажи корректные записи для восстановления продукта." }, { status: 400 });
  }
  const entryIds: string[] = [...new Set(rawEntryIds.map(id => idString(id) as string))];
  const servingGram = restoring && body.servingGram !== null && body.servingGram !== undefined && body.servingGram !== "" ? finiteNumber(body.servingGram) : null;
  if (servingGram !== null && !(servingGram > 0)) {
    return NextResponse.json({ error: "Укажи корректный размер порции." }, { status: 400 });
  }
  const values = {
    name: name.slice(0, 150),
    brand: String(body.brand || "").trim().slice(0, 100) || null,
    barcode: restoring && typeof body.barcode === "string" ? body.barcode.trim() || null : null,
    source: restoring && typeof body.source === "string" && body.source.trim() ? body.source.trim().slice(0, 40) : "CUSTOM",
    imageUrl: String(body.imageUrl || "").trim() || null,
    servingGram,
    calories100g: Number(body.calories100g),
    protein100g: Number(body.protein100g),
    fat100g: Number(body.fat100g),
    carbs100g: Number(body.carbs100g),
  };

  let restoredEntryIds: string[] = [];
  try {
    const product = await db.$transaction(async tx => {
      const created = await tx.foodProduct.create({
        data: { ...values, ...(restore ? { id: restore.id, createdAt: restore.createdAt, updatedAt: restore.updatedAt } : {}) },
      });
      if (entryIds.length) {
        await tx.foodEntry.updateMany({ where: { id: { in: entryIds }, productId: null }, data: { productId: created.id } });
        const linked = await tx.foodEntry.findMany({ where: { id: { in: entryIds }, productId: created.id }, select: { id: true } });
        restoredEntryIds = linked.map(entry => entry.id);
      }
      return created;
    });
    return NextResponse.json({ product: mapFoodProductSnapshot(product), ...(restoring ? { entryIds: restoredEntryIds } : {}) }, { status: restoring ? 201 : 200 });
  } catch (error) {
    const response = restoreWriteError(error);
    if (response) return response;
    throw error;
  }
}
