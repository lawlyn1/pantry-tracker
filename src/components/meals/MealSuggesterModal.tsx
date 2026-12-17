"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MealSuggestion } from "@/lib/schemas/ai";
import type { MealPlan } from "@/types/database";

interface MealSuggesterModalProps {
  userId: string;
  targetDate: string;
  defaultFocusExpiring?: boolean;
  onClose: () => void;
  onAdded: (meal: MealPlan) => void;
}

export function MealSuggesterModal({
  userId,
  targetDate,
  defaultFocusExpiring = true,
  onClose,
  onAdded,
}: MealSuggesterModalProps) {
  const [mealType, setMealType] = useState<
    "any" | "breakfast" | "lunch" | "dinner" | "snack"
  >("any");
  const [focusExpiring, setFocusExpiring] = useState(defaultFocusExpiring);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<MealSuggestion[]>([]);
  const [addingIdx, setAddingIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/meals/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealType,
          focusExpiring,
          date: targetDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate ideas.");
      setSuggestions((json.suggestions ?? []) as MealSuggestion[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate meal ideas."
      );
    } finally {
      setLoading(false);
    }
  }

  async function addSuggestion(s: MealSuggestion, idx: number, logNow: boolean) {
    setAddingIdx(idx);
    try {
      const supabase = createClient();
      const { data, error: insertErr } = await supabase
        .from("meal_plans")
        .insert({
          user_id: userId,
          plan_date: targetDate,
          meal_type: s.meal_type,
          title: s.title,
          description: s.description,
          ingredients_json: s.ingredients,
          calories: s.calories,
          protein_g: s.protein_g,
          carbs_g: s.carbs_g,
          fat_g: s.fat_g,
          is_logged: logNow,
        })
        .select("*")
        .single();

      if (insertErr || !data) {
        throw new Error(insertErr?.message || "Failed to save meal.");
      }

      onAdded(data as MealPlan);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save meal.");
    } finally {
      setAddingIdx(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold">AI Meal Suggester</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-4 flex-1">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Meal Type</label>
                <select
                  value={mealType}
                  onChange={(e) =>
                    setMealType(
                      e.target.value as
                        | "any"
                        | "breakfast"
                        | "lunch"
                        | "dinner"
                        | "snack"
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                >
                  <option value="any">Any Meal</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </div>
              <label className="flex items-center gap-2 pt-5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={focusExpiring}
                  onChange={(e) => setFocusExpiring(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4"
                />
                Prioritize expiring foods
              </label>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={generate}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {loading ? "Cooking up ideas..." : "Generate Ideas from My Pantry"}
            </button>
          </div>

          {error && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {error}
            </div>
          )}

          <div className="space-y-3">
            {suggestions.map((s, idx) => (
              <div
                key={idx}
                className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-400">
                      {s.meal_type} · {s.prep_time_mins} min
                    </span>
                    <h3 className="font-semibold text-sm text-slate-100">
                      {s.title}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-200 shrink-0">
                    {Math.round(s.calories)} kcal
                  </span>
                </div>

                <p className="text-xs text-slate-400">{s.description}</p>

                <div className="flex gap-3 text-[11px] text-slate-300">
                  <span>P: {Math.round(s.protein_g)}g</span>
                  <span>C: {Math.round(s.carbs_g)}g</span>
                  <span>F: {Math.round(s.fat_g)}g</span>
                </div>

                {s.ingredients.length > 0 && (
                  <p className="text-[11px] text-slate-400">
                    <span className="text-slate-300 font-medium">Uses: </span>
                    {s.ingredients.map((i) => `${i.name} (${i.amount})`).join(", ")}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={addingIdx === idx}
                    onClick={() => addSuggestion(s, idx, false)}
                    className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                  >
                    Add to Plan
                  </button>
                  <button
                    type="button"
                    disabled={addingIdx === idx}
                    onClick={() => addSuggestion(s, idx, true)}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Log Eaten
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
