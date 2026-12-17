import { describe, expect, it } from "vitest";
import {
  MealSuggestionsResponseSchema,
  ParsedReceiptSchema,
  RecognizedFoodSchema,
} from "./ai";

describe("AI Zod schemas", () => {
  it("parses valid receipt payload and defaults fallback fields safely", () => {
    const parsed = ParsedReceiptSchema.parse({
      store_name: "Trader Joe's",
      purchased_at: "2026-12-15",
      total_amount: 34.92,
      items: [
        {
          name: "Organic Chicken Breast",
          quantity: 2,
          unit: "lb",
          price: 12.99,
          category: "Meat & Seafood",
          location: "fridge",
          estimated_shelf_life_days: 4,
          is_food: true,
          calories_per_serving: 165,
          protein_g: 31,
          carbs_g: 0,
          fat_g: 3.6,
        },
        {
          name: "Paper Towels",
          is_food: false,
          price: 5.99,
        },
      ],
    });

    expect(parsed.store_name).toBe("Trader Joe's");
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0].location).toBe("fridge");
    expect(parsed.items[1].is_food).toBe(false);
    expect(parsed.items[1].location).toBe("pantry");
  });

  it("parses recognized food photo payload", () => {
    const food = RecognizedFoodSchema.parse({
      name: "Hass Avocados",
      category: "Produce",
      location: "pantry",
      quantity: 3,
      unit: "count",
      estimated_shelf_life_days: 5,
      calories_per_serving: 240,
      protein_g: 3,
      carbs_g: 12,
      fat_g: 22,
    });

    expect(food.name).toBe("Hass Avocados");
    expect(food.quantity).toBe(3);
  });

  it("parses AI meal suggestions payload", () => {
    const meals = MealSuggestionsResponseSchema.parse({
      suggestions: [
        {
          title: "Avocado Chicken Bowl",
          meal_type: "dinner",
          prep_time_mins: 20,
          description: "High-protein bowl using expiring chicken and avocado.",
          steps: ["Cook chicken", "Slice avocado", "Serve over rice"],
          ingredients: [
            {
              name: "Organic Chicken Breast",
              amount: "0.5 lb",
              pantry_item_id: "abc-123",
              deduct_quantity: 0.5,
            },
          ],
          missing_ingredients: [],
          calories: 520,
          protein_g: 46,
          carbs_g: 42,
          fat_g: 18,
        },
      ],
    });

    expect(meals.suggestions).toHaveLength(1);
    expect(meals.suggestions[0].ingredients[0].pantry_item_id).toBe("abc-123");
  });
});
