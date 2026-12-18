export function dayKey(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function parseDay(value: unknown, hour = 0) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return null;
  const date = new Date(`${value}T${String(hour).padStart(2, "0")}:00:00`);
  return Number.isFinite(date.getTime()) && dayKey(date) === value ? date : null;
}

export function shiftDay(value: string, days: number) {
  const date = parseDay(value, 12) ?? new Date();
  date.setDate(date.getDate() + days);
  return dayKey(date);
}
