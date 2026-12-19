export type FoodValues = {
  name: string;
  brand?: string | null;
  barcode?: string | null;
  imageUrl?: string | null;
  calories100g: number;
  protein100g: number;
  fat100g: number;
  carbs100g: number;
  servingGram?: number | null;
  source?: string;
};

export function numberOrZero(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

export function mapFoodProduct(product: FoodValues & { id: string }) {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand || "",
    barcode: product.barcode || "",
    imageUrl: product.imageUrl || "",
    calories100g: product.calories100g,
    protein100g: product.protein100g,
    fat100g: product.fat100g,
    carbs100g: product.carbs100g,
    servingGram: product.servingGram || null,
    source: product.source || "CUSTOM",
  };
}

export function mapFoodProductSnapshot(product: FoodValues & { id: string; createdAt: Date; updatedAt: Date }) {
  return { ...mapFoodProduct(product), createdAt: product.createdAt, updatedAt: product.updatedAt };
}
