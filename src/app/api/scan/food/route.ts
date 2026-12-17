import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractJsonText, getGeminiClient, getGeminiModel } from "@/lib/ai/gemini";
import { RecognizedFoodSchema } from "@/lib/schemas/ai";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const FOOD_PHOTO_PROMPT = `You are a food & grocery recognition assistant.
Identify the primary food item or packaged food in this photo (produce, meat, dairy, snack, beverage, etc.).
Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "name": "Clear food name (e.g. Hass Avocados, Fairlife 2% Milk, Gala Apples)",
  "brand": "string or null",
  "category": "Produce | Dairy | Meat & Seafood | Bakery | Frozen | Pantry | Beverages | Snacks | Condiments | Other",
  "location": "fridge | freezer | pantry",
  "quantity": number,
  "unit": "count | lb | oz | g | kg | bag | box | bottle | carton | pack",
  "estimated_shelf_life_days": integer,
  "calories_per_serving": number or null,
  "protein_g": number or null,
  "carbs_g": number or null,
  "fat_g": number or null,
  "servings_per_container": number or null,
  "serving_size_label": "string or null"
}
Count visible individual pieces when appropriate (e.g. 3 bananas -> quantity: 3, unit: "count"). Estimate realistic shelf life and per-serving macros.`;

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

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing food photo." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Photo exceeds 10MB limit." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "image/jpeg";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Please upload an image file (JPEG, PNG, WEBP)." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64Data = buffer.toString("base64");

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: "user",
          parts: [
            { text: FOOD_PHOTO_PROMPT },
            {
              inlineData: {
                mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.15,
      },
    });

    const jsonText = extractJsonText(response.text);
    const parsedRaw = JSON.parse(jsonText);
    const validated = RecognizedFoodSchema.parse(parsedRaw);

    return NextResponse.json({ food: validated });
  } catch (err) {
    console.error("Food recognition error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to identify food from photo.",
      },
      { status: 500 }
    );
  }
}
