"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { calculateDailyMacros, getTodayIsoDate } from "@/lib/utils/pantry";
import type { MealPlan } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";
import { MealSuggesterModal } from "./MealSuggesterModal";
import { QuickLogPantryModal } from "./QuickLogPantryModal";

interface MealsDashboardProps {
  userId: string;
  initialFocusExpiring?: boolean;
}

export function MealsDashboard({
  userId,
  initialFocusExpiring = false,
}: MealsDashboardProps) {
  const { meals, setMeals, pantryItems, setPantryItems, profile } =
    usePantryData();
  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [showSuggester, setShowSuggester] = useState(initialFocusExpiring);
  const [showQuickLog, setShowQuickLog] = useState(false);

  const targets = {
    calories: profile?.daily_calories_target ?? 2000,
    protein_g: profile?.daily_protein_g ?? 150,
    carbs_g: profile?.daily_carbs_g ?? 200,
    fat_g: profile?.daily_fat_g ?? 65,
  };

  const dayMeals = useMemo(
    () => meals.filter((m) => m.plan_date === selectedDate),
    [meals, selectedDate]
  );

  const loggedTotals = useMemo(
    () => calculateDailyMacros(dayMeals, true),
    [dayMeals]
  );

  async function toggleLogged(meal: MealPlan) {
    const nextLogged = !meal.is_logged;
    setMeals((prev) =>
      prev.map((m) => (m.id === meal.id ? { ...m, is_logged: nextLogged } : m))
    );

    const supabase = createClient();
    await supabase
      .from("meal_plans")
      .update({ is_logged: nextLogged })
      .eq("id", meal.id);

    if (nextLogged && Array.isArray(meal.ingredients_json)) {
      for (const ing of meal.ingredients_json) {
        if (!ing.pantry_item_id || !ing.deduct_quantity) continue;
        const match = pantryItems.find((p) => p.id === ing.pantry_item_id);
        if (!match) continue;
        const nextQty = Math.max(
          0,
          Math.round((match.quantity - ing.deduct_quantity) * 100) / 100
        );
        const nextStatus = nextQty <= 0 ? "consumed" : "in_stock";
        setPantryItems((prev) =>
          prev.map((p) =>
            p.id === match.id
              ? { ...p, quantity: nextQty, status: nextStatus }
              : p
          )
        );
        await supabase
          .from("pantry_items")
          .update({ quantity: nextQty, status: nextStatus })
          .eq("id", match.id);
      }
    }
  }

  async function deleteMeal(id: string) {
    setMeals((prev) => prev.filter((m) => m.id !== id));
    const supabase = createClient();
    await supabase.from("meal_plans").delete().eq("id", id);
  }

  const macroBars = [
    {
      label: "Calories",
      val: loggedTotals.calories,
      target: targets.calories,
      unit: "kcal",
      color: "bg-emerald-500",
    },
    {
      label: "Protein",
      val: loggedTotals.protein_g,
      target: targets.protein_g,
      unit: "g",
      color: "bg-sky-400",
    },
    {
      label: "Carbs",
      val: loggedTotals.carbs_g,
      target: targets.carbs_g,
      unit: "g",
      color: "bg-amber-400",
    },
    {
      label: "Fat",
      val: loggedTotals.fat_g,
      target: targets.fat_g,
      unit: "g",
      color: "bg-rose-400",
    },
  ];

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meals & Macros</h1>
          <p className="text-xs text-slate-400">
            Track daily intake & cook expiring ingredients first
          </p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs"
        />
      </header>

      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Daily Macro Progress
          </span>
          <span className="text-xs text-slate-400">
            {Math.round(loggedTotals.calories)} / {targets.calories} kcal
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {macroBars.map((m) => {
            const pct = m.target > 0 ? Math.min(100, (m.val / m.target) * 100) : 0;
            return (
              <div key={m.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">{m.label}</span>
                  <span className="font-semibold tabular-nums">
                    {Math.round(m.val)}/{m.target}
                    {m.unit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${m.color} transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setShowSuggester(true)}
          className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          AI Meal Ideas
        </button>
        <button
          type="button"
          onClick={() => setShowQuickLog(true)}
          className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Log Pantry Item
        </button>
      </div>

      {dayMeals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center space-y-2">
          <Utensils className="w-7 h-7 text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-300">
            No meals logged for {selectedDate}
          </p>
          <p className="text-xs text-slate-500">
            Tap AI Meal Ideas to cook with what you have, or quick-log an item from your pantry.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {dayMeals.map((meal) => (
            <div
              key={meal.id}
              className={`rounded-2xl border p-3.5 space-y-2 transition ${
                meal.is_logged
                  ? "bg-slate-900 border-emerald-500/30"
                  : "bg-slate-900/60 border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleLogged(meal)}
                  className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                >
                  {meal.is_logged ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-400">
                      {meal.meal_type} · {meal.is_logged ? "Logged" : "Planned"}
                    </span>
                    <h3 className="font-semibold text-sm text-slate-100 truncate">
                      {meal.title}
                    </h3>
                    {meal.description && (
                      <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">
                        {meal.description}
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  aria-label="Delete meal"
                  onClick={() => deleteMeal(meal.id)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 pl-7 text-[11px] text-slate-300">
                <span className="font-semibold">{Math.round(meal.calories)} kcal</span>
                <span>P {Math.round(meal.protein_g)}g</span>
                <span>C {Math.round(meal.carbs_g)}g</span>
                <span>F {Math.round(meal.fat_g)}g</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showSuggester && (
        <MealSuggesterModal
          userId={userId}
          targetDate={selectedDate}
          defaultFocusExpiring={initialFocusExpiring}
          onClose={() => setShowSuggester(false)}
          onAdded={(newMeal) => setMeals((prev) => [newMeal, ...prev])}
        />
      )}

      {showQuickLog && (
        <QuickLogPantryModal
          userId={userId}
          targetDate={selectedDate}
          pantryItems={pantryItems.filter(
            (i) => i.status !== "consumed" && i.quantity > 0
          )}
          onClose={() => setShowQuickLog(false)}
          onLogged={(newMeal, updatedItem) => {
            setMeals((prev) => [newMeal, ...prev]);
            setPantryItems((prev) =>
              prev.map((p) => (p.id === updatedItem.id ? updatedItem : p))
            );
          }}
        />
      )}
    </div>
  );
}
