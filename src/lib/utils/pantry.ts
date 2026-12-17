import type { MealPlan, StorageLocation } from "@/types/database";

export type ExpirationStatusKind = "expired" | "expiring_soon" | "fresh" | "none";

export interface ExpirationInfo {
  status: ExpirationStatusKind;
  daysRemaining: number | null;
}

export function getTodayIsoDate(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const day = String(referenceDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDate(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
  dt.setUTCDate(dt.getUTCDate() + Math.round(days));
  return dt.toISOString().slice(0, 10);
}

export function getExpirationStatus(
  expiresAt: string | null | undefined,
  warningDays = 3,
  todayStr = getTodayIsoDate()
): ExpirationInfo {
  if (!expiresAt) {
    return { status: "none", daysRemaining: null };
  }

  const [ey, em, ed] = expiresAt.split("-").map(Number);
  const [ty, tm, td] = todayStr.split("-").map(Number);

  if (!ey || !em || !ed || !ty || !tm || !td) {
    return { status: "none", daysRemaining: null };
  }

  const expUtc = Date.UTC(ey, em - 1, ed);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const daysRemaining = Math.round((expUtc - todayUtc) / 86_400_000);

  if (daysRemaining < 0) {
    return { status: "expired", daysRemaining };
  }
  if (daysRemaining <= warningDays) {
    return { status: "expiring_soon", daysRemaining };
  }
  return { status: "fresh", daysRemaining };
}

export interface MacroTotals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export function calculateDailyMacros(
  meals: Pick<MealPlan, "calories" | "protein_g" | "carbs_g" | "fat_g" | "is_logged">[],
  onlyLogged = true
): MacroTotals {
  return meals.reduce<MacroTotals>(
    (acc, meal) => {
      if (onlyLogged && !meal.is_logged) return acc;
      return {
        calories: Math.round((acc.calories + (Number(meal.calories) || 0)) * 10) / 10,
        protein_g: Math.round((acc.protein_g + (Number(meal.protein_g) || 0)) * 10) / 10,
        carbs_g: Math.round((acc.carbs_g + (Number(meal.carbs_g) || 0)) * 10) / 10,
        fat_g: Math.round((acc.fat_g + (Number(meal.fat_g) || 0)) * 10) / 10,
      };
    },
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );
}

export interface NormalizedBarcodeProduct {
  barcode: string;
  name: string;
  brand: string | null;
  category: string;
  location: StorageLocation;
  image_url: string | null;
  serving_size_label: string | null;
  servings_per_container: number;
  calories_per_serving: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  estimated_shelf_life_days: number;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 10) / 10;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.round(parsed * 10) / 10;
  }
  return null;
}

export function inferCategoryAndZone(rawCategories: string): {
  category: string;
  location: StorageLocation;
  shelfLifeDays: number;
} {
  const lower = rawCategories.toLowerCase();
  if (lower.includes("frozen") || lower.includes("ice cream")) {
    return { category: "Frozen", location: "freezer", shelfLifeDays: 120 };
  }
  if (lower.includes("dairy") || lower.includes("milk") || lower.includes("yogurt") || lower.includes("cheese")) {
    return { category: "Dairy", location: "fridge", shelfLifeDays: 14 };
  }
  if (lower.includes("meat") || lower.includes("poultry") || lower.includes("fish") || lower.includes("seafood")) {
    return { category: "Meat & Seafood", location: "fridge", shelfLifeDays: 5 };
  }
  if (lower.includes("beverage") || lower.includes("juice") || lower.includes("drink")) {
    return { category: "Beverages", location: "fridge", shelfLifeDays: 30 };
  }
  if (lower.includes("fruit") || lower.includes("vegetable") || lower.includes("produce")) {
    return { category: "Produce", location: "fridge", shelfLifeDays: 7 };
  }
  if (lower.includes("snack") || lower.includes("chip") || lower.includes("cookie") || lower.includes("cracker")) {
    return { category: "Snacks", location: "pantry", shelfLifeDays: 90 };
  }
  if (lower.includes("bread") || lower.includes("bakery")) {
    return { category: "Bakery", location: "pantry", shelfLifeDays: 7 };
  }
  return { category: "Pantry", location: "pantry", shelfLifeDays: 180 };
}

export function normalizeOpenFoodFactsProduct(
  barcode: string,
  payload: unknown
): NormalizedBarcodeProduct | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { status?: number; product?: Record<string, unknown> };
  if (record.status !== 1 || !record.product) return null;

  const p = record.product;
  const nutriments = (p.nutriments ?? {}) as Record<string, unknown>;

  const name =
    (typeof p.product_name_en === "string" && p.product_name_en.trim()) ||
    (typeof p.product_name === "string" && p.product_name.trim()) ||
    (typeof p.generic_name === "string" && p.generic_name.trim()) ||
    `Product ${barcode}`;

  const brand =
    typeof p.brands === "string" && p.brands.trim()
      ? p.brands.split(",")[0].trim()
      : null;

  const rawCategories =
    (typeof p.categories === "string" && p.categories) ||
    (Array.isArray(p.categories_tags) ? p.categories_tags.join(" ") : "");
  const { category, location, shelfLifeDays } = inferCategoryAndZone(rawCategories);

  const hasServing =
    toFiniteNumber(nutriments["energy-kcal_serving"]) !== null ||
    toFiniteNumber(nutriments["proteins_serving"]) !== null;

  const calories = hasServing
    ? toFiniteNumber(nutriments["energy-kcal_serving"])
    : toFiniteNumber(nutriments["energy-kcal_100g"]);
  const protein = hasServing
    ? toFiniteNumber(nutriments["proteins_serving"])
    : toFiniteNumber(nutriments["proteins_100g"]);
  const carbs = hasServing
    ? toFiniteNumber(nutriments["carbohydrates_serving"])
    : toFiniteNumber(nutriments["carbohydrates_100g"]);
  const fat = hasServing
    ? toFiniteNumber(nutriments["fat_serving"])
    : toFiniteNumber(nutriments["fat_100g"]);

  const servingLabel =
    typeof p.serving_size === "string" && p.serving_size.trim()
      ? p.serving_size.trim()
      : hasServing
      ? "1 serving"
      : "100g";

  const imageUrl =
    (typeof p.image_front_small_url === "string" && p.image_front_small_url) ||
    (typeof p.image_url === "string" && p.image_url) ||
    null;

  return {
    barcode,
    name,
    brand,
    category,
    location,
    image_url: imageUrl,
    serving_size_label: servingLabel,
    servings_per_container: 1,
    calories_per_serving: calories,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    estimated_shelf_life_days: shelfLifeDays,
  };
}

export function formatCurrency(amount: number | null | undefined, currency = "USD"): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "—";
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function normalizeItemNameForHistory(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
