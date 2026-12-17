import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { extractJsonText, getGeminiClient, getGeminiModel } from "@/lib/ai/gemini";
import { MealSuggestionsResponseSchema } from "@/lib/schemas/ai";
import { calculateDailyMacros, getExpirationStatus, getTodayIsoDate } from "@/lib/utils/pantry";
import type { MealPlan, PantryItem, Profile } from "@/types/database";

const SuggestRequestSchema = z.object({
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack", "any"]).optional().default("any"),
  focusExpiring: z.boolean().optional().default(true),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured." },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { mealType, focusExpiring, date } = SuggestRequestSchema.parse(body);
    const targetDate = date || getTodayIsoDate();

    const [{ data: profileData }, { data: pantryData }, { data: mealsData }] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("pantry_items")
          .select("*")
          .eq("user_id", user.id)
          .in("status", ["in_stock", "low"])
          .gt("quantity", 0)
          .order("expires_at", { ascending: true, nullsFirst: false }),
        supabase
          .from("meal_plans")
          .select("*")
          .eq("user_id", user.id)
          .eq("plan_date", targetDate),
      ]);

    const profile = profileData as Profile | null;
    const items = (pantryData ?? []) as PantryItem[];
    const meals = (mealsData ?? []) as MealPlan[];

    const warningDays = profile?.expiring_soon_days ?? 3;
    const targets = {
      calories: profile?.daily_calories_target ?? 2000,
      protein_g: profile?.daily_protein_g ?? 150,
      carbs_g: profile?.daily_carbs_g ?? 200,
      fat_g: profile?.daily_fat_g ?? 65,
    };

    const consumedToday = calculateDailyMacros(meals, true);
    const remaining = {
      calories: Math.max(0, targets.calories - consumedToday.calories),
      protein_g: Math.max(0, targets.protein_g - consumedToday.protein_g),
      carbs_g: Math.max(0, targets.carbs_g - consumedToday.carbs_g),
      fat_g: Math.max(0, targets.fat_g - consumedToday.fat_g),
    };

    const inventorySummary = items.slice(0, 60).map((item) => {
      const exp = getExpirationStatus(item.expires_at, warningDays, targetDate);
      return {
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        location: item.location,
        expires_at: item.expires_at,
        urgency: exp.status,
        calories_per_serving: item.calories_per_serving,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
      };
    });

    const prompt = `You are a practical home chef & nutrition planner.
Generate 4 realistic meal suggestions using the user's current pantry inventory.
Prioritize items marked urgency="expiring_soon" or "expired" (if safe) when focusExpiring=${focusExpiring}.
Meal type filter: ${mealType === "any" ? "suggest a helpful mix or best-fitting meal_type" : mealType}.
User's remaining daily macro budget for ${targetDate}: ${JSON.stringify(remaining)} (Daily targets: ${JSON.stringify(targets)}).

Available pantry inventory:
${JSON.stringify(inventorySummary)}

Return ONLY valid JSON (no markdown fences) matching:
{
  "suggestions": [
    {
      "title": "Meal name",
      "meal_type": "breakfast | lunch | dinner | snack",
      "prep_time_mins": 20,
      "description": "1-2 sentence appetizing summary mentioning expiring ingredients used",
      "steps": ["Step 1", "Step 2", "Step 3"],
      "ingredients": [
        {
          "name": "Ingredient name",
          "amount": "e.g. 200g or 2 count",
          "pantry_item_id": "matching id from inventory or null",
          "deduct_quantity": number or null
        }
      ],
      "missing_ingredients": ["Any optional staple not in inventory"],
      "calories": 520,
      "protein_g": 42,
      "carbs_g": 48,
      "fat_g": 16
    }
  ]
}
Only set pantry_item_id to an exact ID from the provided inventory list when that item is used, and deduct_quantity to a reasonable numeric deduction in the item's unit.`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    });

    const jsonText = extractJsonText(response.text);
    const parsed = JSON.parse(jsonText);
    const validated = MealSuggestionsResponseSchema.parse(parsed);

    return NextResponse.json({
      suggestions: validated.suggestions,
      remainingMacros: remaining,
    });
  } catch (err) {
    console.error("Meal suggestion error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate meal suggestions.",
      },
      { status: 500 }
    );
  }
}
