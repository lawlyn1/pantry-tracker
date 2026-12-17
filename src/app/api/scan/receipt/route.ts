import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractJsonText, getGeminiClient, getGeminiModel } from "@/lib/ai/gemini";
import { ParsedReceiptSchema } from "@/lib/schemas/ai";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

const RECEIPT_SYSTEM_PROMPT = `You are a grocery & food receipt extraction engine.
Analyze the provided physical receipt photo, online order screenshot, or receipt PDF.
Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "store_name": "string",
  "purchased_at": "YYYY-MM-DD or null",
  "subtotal": number or null,
  "tax": number or null,
  "total_amount": number or null,
  "currency": "USD",
  "items": [
    {
      "name": "Clean human-readable food name (expand receipt abbreviations like ORG BNSLS CHKN BRST -> Organic Boneless Chicken Breast)",
      "brand": "string or null",
      "quantity": number,
      "unit": "count | lb | oz | g | kg | bag | box | bottle | carton | pack",
      "price": number or null,
      "category": "Produce | Dairy | Meat & Seafood | Bakery | Frozen | Pantry | Beverages | Snacks | Condiments | Other",
      "location": "fridge | freezer | pantry",
      "estimated_shelf_life_days": integer,
      "is_food": boolean,
      "calories_per_serving": number or null,
      "protein_g": number or null,
      "carbs_g": number or null,
      "fat_g": number or null,
      "servings_per_container": number or null,
      "serving_size_label": "string or null"
    }
  ]
}
Rules:
- Expand abbreviated store line items into clear names.
- Set is_food=false for non-food household items (paper towels, soap, bags, fees, tips, deposits), and is_food=true for all food/beverage items.
- Estimate sensible storage location (fridge/freezer/pantry), estimated_shelf_life_days, and approximate per-serving macros for food items.
- Use item line price (not unit price * quantity if already totaled on line).`;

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
      return NextResponse.json({ error: "Missing receipt file." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 10MB limit." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "image/jpeg";
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${mimeType}. Upload JPEG, PNG, WEBP, or PDF.` },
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
            { text: RECEIPT_SYSTEM_PROMPT },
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
        temperature: 0.1,
      },
    });

    const jsonText = extractJsonText(response.text);
    const parsedRaw = JSON.parse(jsonText);
    const validated = ParsedReceiptSchema.parse(parsedRaw);

    return NextResponse.json({ receipt: validated });
  } catch (err) {
    console.error("Receipt scan error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to parse receipt.",
      },
      { status: 500 }
    );
  }
}
