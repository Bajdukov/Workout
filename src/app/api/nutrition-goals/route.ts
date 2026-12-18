import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const goal = await db.nutritionGoal.findUnique({ where: { id: "default" } });
  return NextResponse.json({ goal });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || ["calories", "protein", "fat", "carbs"].some(key => typeof body[key] !== "number")) {
    return NextResponse.json({ error: "Заполни все цели числами от нуля." }, { status: 400 });
  }
  const calories = Number(body.calories);
  const protein = Number(body.protein);
  const fat = Number(body.fat);
  const carbs = Number(body.carbs);

  if (!Number.isFinite(calories) || calories < 0) return NextResponse.json({ error: "Калории должны быть неотрицательным числом." }, { status: 400 });
  if (!Number.isFinite(protein) || protein < 0) return NextResponse.json({ error: "Белки должны быть неотрицательным числом." }, { status: 400 });
  if (!Number.isFinite(fat) || fat < 0) return NextResponse.json({ error: "Жиры должны быть неотрицательным числом." }, { status: 400 });
  if (!Number.isFinite(carbs) || carbs < 0) return NextResponse.json({ error: "Углеводы должны быть неотрицательным числом." }, { status: 400 });

  const values = { calories, protein, fat, carbs };
  const goal = await db.nutritionGoal.upsert({
    where: { id: "default" },
    create: { id: "default", ...values },
    update: values,
  });

  return NextResponse.json({ goal });
}
