import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export function restoreWriteError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Не удалось восстановить запись: такие данные уже существуют." }, { status: 409 });
    }
    if (error.code === "P2003" || error.code === "P2025") {
      return NextResponse.json({ error: "Не удалось восстановить связи записи. Обнови страницу и попробуй ещё раз." }, { status: 409 });
    }
  }
  return null;
}
