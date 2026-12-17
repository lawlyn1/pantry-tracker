"use client";

import { useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MealPlan, MealType, PantryItem } from "@/types/database";

interface QuickLogPantryModalProps {
  userId: string;
  targetDate: string;
  pantryItems: PantryItem[];
  onClose: () => void;
  onLogged: (meal: MealPlan, updatedItem: PantryItem) => void;
}

export function QuickLogPantryModal({
  userId,
  targetDate,
  pantryItems,
  onClose,
  onLogged,
}: QuickLogPantryModalProps) {
  const [search, setSearch] = useState("");
  const [mealType, setMealType] = useState<MealType>("snack");
  const [servings, setServings] = useState("1");
  const [loggingId, setLoggingId] = useState<string | null>(null);

  const filtered = pantryItems.filter((item) =>
    item.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  async function logItem(item: PantryItem) {
    setLoggingId(item.id);
    try {
      const mult = Math.max(0.25, Number(servings) || 1);
      const supabase = createClient();

      const { data: mealData, error: mealErr } = await supabase
        .from("meal_plans")
        .insert({
          user_id: userId,
          plan_date: targetDate,
          meal_type: mealType,
          title: `${item.name}${mult !== 1 ? ` (×${mult})` : ""}`,
          description: item.serving_size_label || "Logged from pantry",
          ingredients_json: [
            {
              name: item.name,
              amount: `${mult} serving`,
              pantry_item_id: item.id,
              deduct_quantity: mult,
            },
          ],
          calories: Math.round((item.calories_per_serving ?? 0) * mult),
          protein_g: Math.round((item.protein_g ?? 0) * mult * 10) / 10,
          carbs_g: Math.round((item.carbs_g ?? 0) * mult * 10) / 10,
          fat_g: Math.round((item.fat_g ?? 0) * mult * 10) / 10,
          is_logged: true,
        })
        .select("*")
        .single();

      if (mealErr || !mealData) throw new Error(mealErr?.message || "Log failed");

      const nextQty = Math.max(0, Math.round((item.quantity - mult) * 100) / 100);
      const nextStatus = nextQty <= 0 ? "consumed" : "in_stock";

      await supabase
        .from("pantry_items")
        .update({ quantity: nextQty, status: nextStatus })
        .eq("id", item.id);

      onLogged(mealData as MealPlan, {
        ...item,
        quantity: nextQty,
        status: nextStatus,
      });
      onClose();
    } finally {
      setLoggingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[85dvh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <h2 className="text-base font-bold">Quick Log from Pantry</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snack">Snack</option>
            </select>
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
              <span className="text-xs text-slate-400">Servings:</span>
              <input
                type="number"
                step="0.5"
                min="0.25"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search in-stock items..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-2">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={loggingId === item.id}
                onClick={() => logItem(item)}
                className="w-full text-left bg-slate-950 hover:bg-slate-800/70 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {item.quantity} {item.unit} left ·{" "}
                    {item.calories_per_serving ?? 0} kcal / svg
                  </p>
                </div>
                {loggingId === item.id ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                ) : (
                  <span className="text-xs font-semibold text-emerald-400 shrink-0">
                    Log
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
