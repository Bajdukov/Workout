import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { numberOrZero } from "@/lib/food";
import { dayKey, parseDay, shiftDay } from "@/lib/dates";
import { MEALS, nutritionTotals } from "@/lib/nutrition";
import { restoreWriteError } from "@/lib/restoreResponse";
import { finiteNumber, idString, jsonDate, record } from "@/lib/validation";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const date = params.get("date") ?? dayKey();
  const days = params.get("days") ?? "1";
  const through = parseDay(date);
  if (!through || !["1", "7", "30"].includes(days)) return NextResponse.json({ error: "Укажи корректную дату и период." }, { status: 400 });
  const end = new Date(through);
  end.setDate(end.getDate() + 1);
  const from = shiftDay(date, 1 - Number(days));
  const start = parseDay(from);
  if (!start) return NextResponse.json({ error: "Укажи корректный период." }, { status: 400 });
  const entries = await db.foodEntry.findMany({
    where: { date: { gte: start, lt: end } },
    orderBy: { createdAt: "asc" },
  });
  if (days === "1") return NextResponse.json({ entries });
  const totals = nutritionTotals(entries);
  return NextResponse.json({ from, through: date, totals, loggedDays: new Set(entries.map(entry => dayKey(entry.date))).size });
}

async function restoreEntry(body: Record<string, unknown>) {
  const id = idString(body.id);
  const createdAt = jsonDate(body.createdAt);
  const start = parseDay(body.date);
  const grams = finiteNumber(body.grams);
  const rawProductId = body.productId;
  const productId = rawProductId == null ? null : idString(rawProductId);
  const name = typeof body.productName === "string" ? body.productName.trim() : "";
  const values = {
    calories100g: finiteNumber(body.calories100g),
    protein100g: finiteNumber(body.protein100g),
    fat100g: finiteNumber(body.fat100g),
    carbs100g: finiteNumber(body.carbs100g),
  };
  if (!id || !createdAt || !start || !(grams > 0) || !MEALS.some(item => item === body.meal) || (rawProductId != null && !productId) || !name || Object.values(values).some(value => !Number.isFinite(value) || value < 0)) {
    return NextResponse.json({ error: "Укажи корректный снимок записи питания." }, { status: 400 });
  }

  // Если продукт отдельно удалили, запись всё равно восстанавливается со своим снимком БЖУ.
  const product = productId ? await db.foodProduct.findUnique({ where: { id: productId }, select: { id: true } }) : null;
  try {
    const entry = await db.foodEntry.create({
      data: {
        id,
        createdAt,
        date: start,
        meal: String(body.meal),
        grams,
        productId: product?.id ?? null,
        productName: name,
        ...values,
      },
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    const response = restoreWriteError(error);
    if (response) return response;
    throw error;
  }
}

export async function POST(request: Request) {
  const body = record(await request.json().catch(() => null));
  if (body?.restore === true) return restoreEntry(body);
  const start = parseDay(body?.date);
  if (!body || !start) return NextResponse.json({ error: "Укажи корректную дату." }, { status: 400 });
  const grams = finiteNumber(body.grams);
  if (!(grams > 0)) return NextResponse.json({ error: "Количество грамм должно быть больше нуля." }, { status: 400 });
  const meal = body.meal ?? "Перекус";
  if (!MEALS.some(item => item === meal)) return NextResponse.json({ error: "Выбери приём пищи." }, { status: 400 });

  const product = body.productId ? await db.foodProduct.findUnique({ where: { id: String(body.productId) } }) : null;
  if (body.productId && !product) return NextResponse.json({ error: "Продукт не найден в каталоге." }, { status: 404 });
  const values = product || {
    name: String(body.productName || "").trim(),
    calories100g: numberOrZero(body.calories100g),
    protein100g: numberOrZero(body.protein100g),
    fat100g: numberOrZero(body.fat100g),
    carbs100g: numberOrZero(body.carbs100g),
  };
  if (!values.name) return NextResponse.json({ error: "Выбери продукт." }, { status: 400 });
  const entry = await db.foodEntry.create({
    data: {
      date: start,
      meal: String(meal),
      grams,
      productId: product?.id,
      productName: values.name,
      calories100g: values.calories100g,
      protein100g: values.protein100g,
      fat100g: values.fat100g,
      carbs100g: values.carbs100g,
    },
  });
  return NextResponse.json({ entry });
}
