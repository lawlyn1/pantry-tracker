"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Edit3,
  Flame,
  Minus,
  Plus,
  Search,
  Sparkles,
  Utensils,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getExpirationStatus, getTodayIsoDate } from "@/lib/utils/pantry";
import type { MealPlan, PantryItem, StorageLocation } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";
import { EditItemModal } from "./EditItemModal";

const ZONE_TABS: { id: "all" | StorageLocation; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fridge", label: "Fridge" },
  { id: "freezer", label: "Freezer" },
  { id: "pantry", label: "Pantry" },
];

export function PantryDashboard({ userId }: { userId: string }) {
  const {
    pantryItems: items,
    setPantryItems: setItems,
    setMeals,
    profile,
  } = usePantryData();
  const expiringSoonDays = profile?.expiring_soon_days ?? 3;

  const [zone, setZone] = useState<"all" | StorageLocation>("all");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeItems = useMemo(
    () => items.filter((item) => item.status !== "consumed" && item.quantity > 0),
    [items]
  );

  const expiringItems = useMemo(() => {
    return activeItems.filter((item) => {
      const info = getExpirationStatus(item.expires_at, expiringSoonDays);
      return info.status === "expired" || info.status === "expiring_soon";
    });
  }, [activeItems, expiringSoonDays]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    activeItems.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [activeItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeItems
      .filter((item) => (zone === "all" ? true : item.location === zone))
      .filter((item) =>
        selectedCategory === "All" ? true : item.category === selectedCategory
      )
      .filter((item) =>
        q
          ? item.name.toLowerCase().includes(q) ||
            (item.brand?.toLowerCase().includes(q) ?? false) ||
            item.category.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (!a.expires_at && !b.expires_at) return a.name.localeCompare(b.name);
        if (!a.expires_at) return 1;
        if (!b.expires_at) return -1;
        return a.expires_at.localeCompare(b.expires_at);
      });
  }, [activeItems, zone, selectedCategory, search]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  async function updateQuantity(item: PantryItem, delta: number) {
    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    const nextStatus = nextQty <= 0 ? "consumed" : "in_stock";
    setItems((prev) =>
      prev.map((p) =>
        p.id === item.id ? { ...p, quantity: nextQty, status: nextStatus } : p
      )
    );

    const supabase = createClient();
    await supabase
      .from("pantry_items")
      .update({ quantity: nextQty, status: nextStatus })
      .eq("id", item.id);
  }

  async function markConsumed(item: PantryItem) {
    setItems((prev) =>
      prev.map((p) =>
        p.id === item.id ? { ...p, quantity: 0, status: "consumed" } : p
      )
    );
    const supabase = createClient();
    await supabase
      .from("pantry_items")
      .update({ quantity: 0, status: "consumed" })
      .eq("id", item.id);
    showToast(`Marked ${item.name} consumed`);
  }

  async function logOneServing(item: PantryItem) {
    const supabase = createClient();
    const today = getTodayIsoDate();
    const { data: insertedMeal } = await supabase
      .from("meal_plans")
      .insert({
        user_id: userId,
        plan_date: today,
        meal_type: "snack",
        title: item.name,
        description: item.serving_size_label || "1 serving from pantry",
        ingredients_json: [
          {
            name: item.name,
            amount: item.serving_size_label || "1 serving",
            pantry_item_id: item.id,
            deduct_quantity: 1,
          },
        ],
        calories: item.calories_per_serving ?? 0,
        protein_g: item.protein_g ?? 0,
        carbs_g: item.carbs_g ?? 0,
        fat_g: item.fat_g ?? 0,
        is_logged: true,
      })
      .select("*")
      .single();

    if (insertedMeal) {
      setMeals((prev) => [insertedMeal as MealPlan, ...prev]);
    }
    await updateQuantity(item, -1);
    showToast(`Logged 1 serving of ${item.name}`);
  }

  async function handleSaveEdit(updated: PantryItem) {
    setItems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    const supabase = createClient();
    await supabase
      .from("pantry_items")
      .update({
        name: updated.name,
        brand: updated.brand,
        category: updated.category,
        location: updated.location,
        quantity: updated.quantity,
        unit: updated.unit,
        status: updated.status,
        expires_at: updated.expires_at,
        calories_per_serving: updated.calories_per_serving,
        protein_g: updated.protein_g,
        carbs_g: updated.carbs_g,
        fat_g: updated.fat_g,
      })
      .eq("id", updated.id);
    showToast("Item updated");
  }

  async function handleDelete(id: string) {
    setItems((prev) => prev.filter((p) => p.id !== id));
    const supabase = createClient();
    await supabase.from("pantry_items").delete().eq("id", id);
    showToast("Item deleted");
  }

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Pantry</h1>
          <p className="text-xs text-slate-400">
            {activeItems.length} item{activeItems.length === 1 ? "" : "s"} in stock
          </p>
        </div>
        <Link
          href="/scan"
          prefetch={true}
          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition"
        >
          + Add / Scan
        </Link>
      </header>

      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-slate-950 font-semibold text-xs px-4 py-2 rounded-full shadow-lg">
          {toast}
        </div>
      )}

      {expiringItems.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-amber-200">
                  Use Soon ({expiringItems.length} item
                  {expiringItems.length === 1 ? "" : "s"})
                </p>
                <p className="text-[11px] text-amber-100/75 line-clamp-1">
                  {expiringItems.map((i) => i.name).join(", ")}
                </p>
              </div>
            </div>
            <Link
              href="/meals?expiring=1"
              prefetch={true}
              className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-400 text-slate-950 px-2.5 py-1.5 rounded-lg"
            >
              <Sparkles className="w-3 h-3" />
              Plan Meal
            </Link>
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search foods, brands, or categories..."
          className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
        />
      </div>

      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
        {ZONE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setZone(tab.id)}
            className={`py-2 text-xs font-semibold rounded-xl transition ${
              zone === tab.id
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {categories.length > 2 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition ${
                selectedCategory === cat
                  ? "bg-slate-100 text-slate-950 border-slate-100"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-slate-300">
            No food items match right now
          </p>
          <p className="text-xs text-slate-500">
            Scan a physical or online receipt, scan a barcode, or snap a photo of your food to stock your pantry.
          </p>
          <Link
            href="/scan"
            prefetch={true}
            className="inline-block px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs"
          >
            Scan Your First Items
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const exp = getExpirationStatus(item.expires_at, expiringSoonDays);
            const expBadge =
              exp.status === "expired"
                ? {
                    text: `Expired ${Math.abs(exp.daysRemaining ?? 0)}d ago`,
                    cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
                  }
                : exp.status === "expiring_soon"
                ? {
                    text:
                      exp.daysRemaining === 0
                        ? "Expires today"
                        : `Exp in ${exp.daysRemaining}d`,
                    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
                  }
                : exp.status === "fresh"
                ? {
                    text: `${exp.daysRemaining}d left`,
                    cls: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
                  }
                : null;

            return (
              <div
                key={item.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-sm text-slate-100 truncate">
                        {item.name}
                      </h3>
                      {expBadge && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${expBadge.cls}`}
                        >
                          {expBadge.text}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {[item.brand, item.category, item.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 bg-slate-950 border border-slate-800 rounded-xl p-1">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => updateQuantity(item, -1)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2 text-xs font-semibold tabular-nums">
                      {item.quantity} {item.unit}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => updateQuantity(item, 1)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    {item.calories_per_serving !== null ? (
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Flame className="w-3 h-3 text-emerald-400" />
                        {Math.round(item.calories_per_serving)} kcal · P
                        {Math.round(item.protein_g ?? 0)}g
                      </span>
                    ) : (
                      <span>No macros set</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => logOneServing(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
                    >
                      <Utensils className="w-3 h-3 text-emerald-400" />
                      Log
                    </button>
                    <button
                      type="button"
                      onClick={() => markConsumed(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
                    >
                      <Check className="w-3 h-3 text-emerald-400" />
                      Done
                    </button>
                    <button
                      type="button"
                      aria-label="Edit item"
                      onClick={() => setEditingItem(item)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingItem && (
        <EditItemModal
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={handleSaveEdit}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
