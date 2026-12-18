import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { mapFoodProduct } from "@/lib/food";
import { finiteNumber, record } from "@/lib/validation";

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
  const values = {
    name: name.slice(0, 150),
    brand: String(body.brand || "").trim().slice(0, 100) || null,
    barcode: null,
    source: "CUSTOM",
    imageUrl: String(body.imageUrl || "").trim() || null,
    calories100g: Number(body.calories100g),
    protein100g: Number(body.protein100g),
    fat100g: Number(body.fat100g),
    carbs100g: Number(body.carbs100g),
  };
  const product = await db.foodProduct.create({ data: values });
  return NextResponse.json({ product: mapFoodProduct(product) });
}
