"use client";

import { useState } from "react";
import { X, Loader2, Trash2 } from "lucide-react";
import type { PantryItem, StorageLocation } from "@/types/database";

interface EditItemModalProps {
  item: PantryItem;
  onClose: () => void;
  onSave: (updated: PantryItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORIES = [
  "Produce",
  "Dairy",
  "Meat & Seafood",
  "Bakery",
  "Frozen",
  "Pantry",
  "Beverages",
  "Snacks",
  "Condiments",
  "Other",
];

export function EditItemModal({
  item,
  onClose,
  onSave,
  onDelete,
}: EditItemModalProps) {
  const [name, setName] = useState(item.name);
  const [brand, setBrand] = useState(item.brand ?? "");
  const [category, setCategory] = useState(item.category);
  const [location, setLocation] = useState<StorageLocation>(item.location);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [unit, setUnit] = useState(item.unit);
  const [expiresAt, setExpiresAt] = useState(item.expires_at ?? "");
  const [calories, setCalories] = useState(
    item.calories_per_serving !== null ? String(item.calories_per_serving) : ""
  );
  const [protein, setProtein] = useState(
    item.protein_g !== null ? String(item.protein_g) : ""
  );
  const [carbs, setCarbs] = useState(
    item.carbs_g !== null ? String(item.carbs_g) : ""
  );
  const [fat, setFat] = useState(
    item.fat_g !== null ? String(item.fat_g) : ""
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedQty = Math.max(0, Number(quantity) || 0);
      await onSave({
        ...item,
        name: name.trim() || item.name,
        brand: brand.trim() || null,
        category,
        location,
        quantity: parsedQty,
        unit: unit.trim() || "count",
        status: parsedQty <= 0 ? "consumed" : item.status === "consumed" ? "in_stock" : item.status,
        expires_at: expiresAt || null,
        calories_per_serving: calories !== "" ? Number(calories) : null,
        protein_g: protein !== "" ? Number(protein) : null,
        carbs_g: carbs !== "" ? Number(carbs) : null,
        fat_g: fat !== "" ? Number(fat) : null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Edit Pantry Item</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Item Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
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
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">Zone</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as StorageLocation)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
              >
                <option value="fridge">Fridge</option>
                <option value="freezer">Freezer</option>
                <option value="pantry">Pantry</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">Quantity</label>
              <input
                type="number"
                step="0.25"
                min="0"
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
            <label className="text-xs text-slate-400">Expiration Date</label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm"
            />
          </div>

          <div className="pt-1 border-t border-slate-800">
            <p className="text-xs font-medium text-slate-300 mb-2">
              Macros (per serving)
            </p>
            <div className="grid grid-cols-4 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Cal</label>
                <input
                  type="number"
                  step="1"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Protein (g)</label>
                <input
                  type="number"
                  step="0.5"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Carbs (g)</label>
                <input
                  type="number"
                  step="0.5"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Fat (g)</label>
                <input
                  type="number"
                  step="0.5"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={async () => {
                setSaving(true);
                try {
                  await onDelete(item.id);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              className="px-3.5 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-sm font-medium flex items-center gap-1.5 hover:bg-rose-500/20"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
