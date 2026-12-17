import { z } from "zod";

export const StorageLocationSchema = z.enum(["fridge", "freezer", "pantry"]);
export const MealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);

export const ReceiptLineItemSchema = z.object({
  name: z.string().min(1),
  brand: z.string().nullable().optional().default(null),
  quantity: z.number().positive().catch(1),
  unit: z.string().min(1).catch("count"),
  price: z.number().nonnegative().nullable().optional().default(null),
  category: z.string().min(1).catch("Other"),
  location: StorageLocationSchema.catch("pantry"),
  estimated_shelf_life_days: z.number().int().min(1).max(1825).catch(14),
  is_food: z.boolean().catch(true),
  calories_per_serving: z.number().nonnegative().nullable().optional().default(null),
  protein_g: z.number().nonnegative().nullable().optional().default(null),
  carbs_g: z.number().nonnegative().nullable().optional().default(null),
  fat_g: z.number().nonnegative().nullable().optional().default(null),
  servings_per_container: z.number().positive().nullable().optional().default(1),
  serving_size_label: z.string().nullable().optional().default(null),
});

export const ParsedReceiptSchema = z.object({
  store_name: z.string().min(1).catch("Unknown Store"),
  purchased_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  subtotal: z.number().nonnegative().nullable().optional().default(null),
  tax: z.number().nonnegative().nullable().optional().default(null),
  total_amount: z.number().nonnegative().nullable().optional().default(null),
  currency: z.string().min(1).catch("USD"),
  items: z.array(ReceiptLineItemSchema).default([]),
});

export const RecognizedFoodSchema = z.object({
  name: z.string().min(1),
  brand: z.string().nullable().optional().default(null),
  category: z.string().min(1).catch("Produce"),
  location: StorageLocationSchema.catch("fridge"),
  quantity: z.number().positive().catch(1),
  unit: z.string().min(1).catch("count"),
  estimated_shelf_life_days: z.number().int().min(1).max(1825).catch(7),
  calories_per_serving: z.number().nonnegative().nullable().optional().default(null),
  protein_g: z.number().nonnegative().nullable().optional().default(null),
  carbs_g: z.number().nonnegative().nullable().optional().default(null),
  fat_g: z.number().nonnegative().nullable().optional().default(null),
  servings_per_container: z.number().positive().nullable().optional().default(1),
  serving_size_label: z.string().nullable().optional().default(null),
});

export const MealSuggestionIngredientSchema = z.object({
  name: z.string().min(1),
  amount: z.string().min(1),
  pantry_item_id: z.string().nullable().optional().default(null),
  deduct_quantity: z.number().nonnegative().nullable().optional().default(null),
});

export const MealSuggestionSchema = z.object({
  title: z.string().min(1),
  meal_type: MealTypeSchema.catch("dinner"),
  prep_time_mins: z.number().int().positive().catch(20),
  description: z.string().min(1),
  steps: z.array(z.string()).default([]),
  ingredients: z.array(MealSuggestionIngredientSchema).default([]),
  missing_ingredients: z.array(z.string()).default([]),
  calories: z.number().nonnegative().catch(0),
  protein_g: z.number().nonnegative().catch(0),
  carbs_g: z.number().nonnegative().catch(0),
  fat_g: z.number().nonnegative().catch(0),
});

export const MealSuggestionsResponseSchema = z.object({
  suggestions: z.array(MealSuggestionSchema).default([]),
});

export type ReceiptLineItem = z.infer<typeof ReceiptLineItemSchema>;
export type ParsedReceipt = z.infer<typeof ParsedReceiptSchema>;
export type RecognizedFood = z.infer<typeof RecognizedFoodSchema>;
export type MealSuggestion = z.infer<typeof MealSuggestionSchema>;
export type MealSuggestionsResponse = z.infer<typeof MealSuggestionsResponseSchema>;
