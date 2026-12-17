import { describe, expect, it } from "vitest";
import {
  addDaysToDate,
  calculateDailyMacros,
  formatCurrency,
  getExpirationStatus,
  normalizeItemNameForHistory,
  normalizeOpenFoodFactsProduct,
} from "./pantry";

describe("getExpirationStatus", () => {
  it("returns none when expiresAt is null or empty", () => {
    expect(getExpirationStatus(null, 3, "2026-05-10")).toEqual({
      status: "none",
      daysRemaining: null,
    });
  });

  it("identifies expired items", () => {
    expect(getExpirationStatus("2026-05-08", 3, "2026-05-10")).toEqual({
      status: "expired",
      daysRemaining: -2,
    });
  });

  it("identifies items expiring today or within warning window", () => {
    expect(getExpirationStatus("2026-05-10", 3, "2026-05-10")).toEqual({
      status: "expiring_soon",
      daysRemaining: 0,
    });
    expect(getExpirationStatus("2026-05-13", 3, "2026-05-10")).toEqual({
      status: "expiring_soon",
      daysRemaining: 3,
    });
  });

  it("identifies fresh items beyond warning window", () => {
    expect(getExpirationStatus("2026-05-14", 3, "2026-05-10")).toEqual({
      status: "fresh",
      daysRemaining: 4,
    });
  });
});

describe("addDaysToDate", () => {
  it("adds days across month boundaries", () => {
    expect(addDaysToDate("2026-01-30", 5)).toBe("2026-02-04");
  });
});

describe("calculateDailyMacros", () => {
  it("sums only logged meals when onlyLogged is true", () => {
    const totals = calculateDailyMacros([
      {
        calories: 500,
        protein_g: 40,
        carbs_g: 50,
        fat_g: 15,
        is_logged: true,
      },
      {
        calories: 650,
        protein_g: 30,
        carbs_g: 70,
        fat_g: 25,
        is_logged: false,
      },
      {
        calories: 300,
        protein_g: 25.5,
        carbs_g: 20,
        fat_g: 10.2,
        is_logged: true,
      },
    ]);

    expect(totals).toEqual({
      calories: 800,
      protein_g: 65.5,
      carbs_g: 70,
      fat_g: 25.2,
    });
  });
});

describe("normalizeOpenFoodFactsProduct", () => {
  it("extracts serving macros when available", () => {
    const normalized = normalizeOpenFoodFactsProduct("00123456789", {
      status: 1,
      product: {
        product_name: "Greek Yogurt",
        brands: "Chobani, Other",
        categories: "Dairy, Yogurts",
        serving_size: "150 g",
        image_front_small_url: "https://images.openfoodfacts.org/yogurt.jpg",
        nutriments: {
          "energy-kcal_serving": 90,
          proteins_serving: 15,
          carbohydrates_serving: 6,
          fat_serving: 0,
        },
      },
    });

    expect(normalized).toMatchObject({
      barcode: "00123456789",
      name: "Greek Yogurt",
      brand: "Chobani",
      category: "Dairy",
      location: "fridge",
      calories_per_serving: 90,
      protein_g: 15,
      carbs_g: 6,
      fat_g: 0,
      serving_size_label: "150 g",
    });
  });

  it("falls back to 100g macros when serving data is absent", () => {
    const normalized = normalizeOpenFoodFactsProduct("999", {
      status: 1,
      product: {
        product_name_en: "Rolled Oats",
        categories: "Pantry",
        nutriments: {
          "energy-kcal_100g": 389,
          proteins_100g: 16.9,
          carbohydrates_100g: 66.3,
          fat_100g: 6.9,
        },
      },
    });

    expect(normalized?.calories_per_serving).toBe(389);
    expect(normalized?.serving_size_label).toBe("100g");
    expect(normalized?.location).toBe("pantry");
  });

  it("returns null when status is not 1", () => {
    expect(normalizeOpenFoodFactsProduct("000", { status: 0 })).toBeNull();
  });
});

describe("formatting helpers", () => {
  it("formats currency and normalizes item names", () => {
    expect(formatCurrency(12.5)).toBe("$12.50");
    expect(formatCurrency(null)).toBe("—");
    expect(normalizeItemNameForHistory("  Organic   Eggs  ")).toBe(
      "organic eggs"
    );
  });
});
