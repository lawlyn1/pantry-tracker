"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getTodayIsoDate } from "@/lib/utils/pantry";
import type { StorageLocation } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";

interface ManualAddFormProps {
  userId: string;
}

export function ManualAddForm({ userId }: ManualAddFormProps) {
  const router = useRouter();
  const { refreshAll } = usePantryData();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("Pantry");
  const [location, setLocation] = useState<StorageLocation>("pantry");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("count");
  const [expiresAt, setExpiresAt] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: insertErr } = await supabase.from("pantry_items").insert({
        user_id: userId,
        name: name.trim(),
        brand: brand.trim() || null,
        category,
        location,
        quantity: Math.max(0.25, Number(quantity) || 1),
        unit: unit.trim() || "count",
        status: "in_stock",
        purchased_at: getTodayIsoDate(),
        expires_at: expiresAt || null,
        calories_per_serving: calories !== "" ? Number(calories) : null,
        protein_g: protein !== "" ? Number(protein) : null,
        carbs_g: carbs !== "" ? Number(carbs) : null,
        fat_g: fat !== "" ? Number(fat) : null,
        source: "manual",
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
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3.5"
    >
      <h2 className="text-base font-semibold">Manual Entry</h2>

      <div className="space-y-1">
        <label className="text-xs text-slate-400">Food Name *</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Organic Eggs"
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Brand</label>
          <input
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Optional"
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
          >
            <option>Produce</option>
            <option>Dairy</option>
            <option>Meat & Seafood</option>
            <option>Bakery</option>
            <option>Frozen</option>
            <option>Pantry</option>
            <option>Beverages</option>
            <option>Snacks</option>
            <option>Condiments</option>
            <option>Other</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Zone</label>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value as StorageLocation)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2.5 text-sm"
          >
            <option value="fridge">Fridge</option>
            <option value="freezer">Freezer</option>
            <option value="pantry">Pantry</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Qty</label>
          <input
            type="number"
            step="0.25"
            min="0.25"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Unit</label>
          <input
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-slate-400">Expiration Date (optional)</label>
        <input
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
        />
      </div>

      <div className="grid grid-cols-4 gap-2 pt-1">
        <input
          type="number"
          placeholder="Cal"
          value={calories}
          onChange={(e) => setCalories(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
        />
        <input
          type="number"
          placeholder="Prot (g)"
          value={protein}
          onChange={(e) => setProtein(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
        />
        <input
          type="number"
          placeholder="Carb (g)"
          value={carbs}
          onChange={(e) => setCarbs(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
        />
        <input
          type="number"
          placeholder="Fat (g)"
          value={fat}
          onChange={(e) => setFat(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
        />
      </div>

      {error && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
      >
        {saving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Plus className="w-4 h-4" />
        )}
        Add to Pantry
      </button>
    </form>
  );
}
