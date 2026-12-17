"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, ImagePlus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { RecognizedFood } from "@/lib/schemas/ai";
import { addDaysToDate, getTodayIsoDate } from "@/lib/utils/pantry";
import type { StorageLocation } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";

interface FoodPhotoScannerProps {
  userId: string;
}

export function FoodPhotoScanner({ userId }: FoodPhotoScannerProps) {
  const router = useRouter();
  const { refreshAll } = usePantryData();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [food, setFood] = useState<RecognizedFood | null>(null);

  const [name, setName] = useState("");
  const [location, setLocation] = useState<StorageLocation>("fridge");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("count");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setError(null);
    setLoading(true);
    setFood(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/scan/food", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not recognize food.");
      }

      const detected = json.food as RecognizedFood;
      setFood(detected);
      setName(detected.name);
      setLocation(detected.location);
      setQuantity(String(detected.quantity));
      setUnit(detected.unit);
      setExpiresAt(
        addDaysToDate(getTodayIsoDate(), detected.estimated_shelf_life_days)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze photo.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!food) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: insertErr } = await supabase.from("pantry_items").insert({
        user_id: userId,
        name: name.trim() || food.name,
        brand: food.brand,
        category: food.category,
        location,
        quantity: Math.max(0.25, Number(quantity) || 1),
        unit: unit.trim() || "count",
        status: "in_stock",
        purchased_at: getTodayIsoDate(),
        expires_at: expiresAt || null,
        calories_per_serving: food.calories_per_serving,
        protein_g: food.protein_g,
        carbs_g: food.carbs_g,
        fat_g: food.fat_g,
        servings_per_container: food.servings_per_container ?? 1,
        serving_size_label: food.serving_size_label,
        source: "photo",
      });
      if (insertErr) throw new Error(insertErr.message);

      await refreshAll();
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Snap Food or Produce Photo</h2>
          <p className="text-xs text-slate-400">
            Great for loose produce, bakery items, or anything without a barcode. AI identifies it and estimates shelf life & macros.
          </p>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
            <p className="text-sm font-medium">Identifying food...</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label className="cursor-pointer rounded-2xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 p-4 flex flex-col items-center justify-center gap-2 text-center">
              <Camera className="w-6 h-6 text-emerald-400" />
              <span className="text-xs font-semibold text-emerald-200">
                Take Photo
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhoto}
              />
            </label>

            <label className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-950 hover:bg-slate-800/60 p-4 flex flex-col items-center justify-center gap-2 text-center">
              <ImagePlus className="w-6 h-6 text-sky-400" />
              <span className="text-xs font-semibold text-slate-100">
                Choose Image
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhoto}
              />
            </label>
          </div>
        )}

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
            {error}
          </div>
        )}
      </div>

      {food && (
        <form
          onSubmit={handleSave}
          className="bg-slate-900 border border-emerald-500/35 rounded-2xl p-4 space-y-3.5"
        >
          <span className="text-xs font-semibold text-emerald-400">
            Identified: {food.category}
          </span>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Qty</label>
              <input
                type="number"
                step="0.25"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Unit</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Zone</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as StorageLocation)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-1.5 py-2 text-xs"
              >
                <option value="fridge">Fridge</option>
                <option value="freezer">Freezer</option>
                <option value="pantry">Pantry</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Expires</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-1.5 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Add to Pantry
          </button>
        </form>
      )}
    </div>
  );
}
