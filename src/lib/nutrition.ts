export const MEALS = ["Завтрак", "Обед", "Ужин", "Перекус"] as const;

export const NUTRIENTS = [
  { key: "calories", field: "calories100g", label: "Калории", unit: "ккал" },
  { key: "protein", field: "protein100g", label: "Белки", unit: "г" },
  { key: "fat", field: "fat100g", label: "Жиры", unit: "г" },
  { key: "carbs", field: "carbs100g", label: "Углеводы", unit: "г" },
] as const;

export type Totals = Record<(typeof NUTRIENTS)[number]["key"], number>;
type NutritionValues = Record<(typeof NUTRIENTS)[number]["field"], number>;

export function nutritionTotals(entries: (NutritionValues & { grams: number })[]): Totals {
  const totals: Totals = { calories: 0, protein: 0, fat: 0, carbs: 0 };
  for (const entry of entries) {
    for (const { key, field } of NUTRIENTS) totals[key] += entry[field] * (entry.grams / 100);
  }
  return totals;
}
