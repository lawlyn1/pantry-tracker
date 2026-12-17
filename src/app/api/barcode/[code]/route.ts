import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeOpenFoodFactsProduct } from "@/lib/utils/pantry";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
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

    const { code } = await params;
    const cleanCode = code.replace(/[^0-9A-Za-z-]/g, "").trim();
    if (!cleanCode) {
      return NextResponse.json({ error: "Invalid barcode." }, { status: 400 });
    }

    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json`,
      {
        headers: {
          "User-Agent": "PantryTrackerPWA/1.0 (https://github.com/pantry-tracker)",
        },
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return NextResponse.json({ found: false, barcode: cleanCode });
    }

    const payload = await response.json();
    const product = normalizeOpenFoodFactsProduct(cleanCode, payload);

    if (!product) {
      return NextResponse.json({ found: false, barcode: cleanCode });
    }

    return NextResponse.json({ found: true, product });
  } catch (err) {
    console.error("Barcode lookup error:", err);
    return NextResponse.json(
      { error: "Failed to look up barcode." },
      { status: 500 }
    );
  }
}
