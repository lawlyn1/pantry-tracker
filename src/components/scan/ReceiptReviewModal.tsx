"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ParsedReceipt, ReceiptLineItem } from "@/lib/schemas/ai";
import {
  addDaysToDate,
  getTodayIsoDate,
  normalizeItemNameForHistory,
} from "@/lib/utils/pantry";
import type { ReceiptSourceType, StorageLocation } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";

interface EditableReceiptItem extends ReceiptLineItem {
  selected: boolean;
  expires_at: string;
}

interface ReceiptReviewModalProps {
  receipt: ParsedReceipt;
  sourceType: ReceiptSourceType;
  storagePath: string | null;
  userId: string;
  onClose: () => void;
}

export function ReceiptReviewModal({
  receipt,
  sourceType,
  storagePath,
  userId,
  onClose,
}: ReceiptReviewModalProps) {
  const router = useRouter();
  const { refreshAll } = usePantryData();
  const today = getTodayIsoDate();
  const initialDate = receipt.purchased_at || today;

  const [storeName, setStoreName] = useState(receipt.store_name);
  const [purchasedAt, setPurchasedAt] = useState(initialDate);
  const [totalAmount, setTotalAmount] = useState(
    receipt.total_amount !== null && receipt.total_amount !== undefined
      ? String(receipt.total_amount)
      : ""
  );
  const [items, setItems] = useState<EditableReceiptItem[]>(() =>
    receipt.items.map((item) => ({
      ...item,
      selected: item.is_food,
      expires_at: addDaysToDate(
        initialDate,
        item.estimated_shelf_life_days || 14
      ),
    }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateItem(idx: number, patch: Partial<EditableReceiptItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  async function handleConfirmSave() {
    const selectedItems = items.filter((i) => i.selected && i.name.trim() !== "");
    if (selectedItems.length === 0) {
      setError("Select at least one food item to add.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();

      const { data: insertedReceipt, error: receiptErr } = await supabase
        .from("receipts")
        .insert({
          user_id: userId,
          store_name: storeName.trim() || "Unknown Store",
          purchased_at: purchasedAt || today,
          source_type: sourceType,
          storage_path: storagePath,
          subtotal: receipt.subtotal,
          tax: receipt.tax,
          total_amount: totalAmount !== "" ? Number(totalAmount) : receipt.total_amount,
          currency: receipt.currency || "USD",
          raw_extracted_json: receipt,
        })
        .select("id")
        .single();

      if (receiptErr || !insertedReceipt) {
        throw new Error(receiptErr?.message || "Failed to save receipt.");
      }

      const pantryRows = selectedItems.map((item) => ({
        user_id: userId,
        receipt_id: insertedReceipt.id,
        name: item.name.trim(),
        brand: item.brand || null,
        category: item.category || "Other",
        location: item.location,
        quantity: item.quantity || 1,
        unit: item.unit || "count",
        status: "in_stock" as const,
        purchase_price: item.price,
        purchased_at: purchasedAt || today,
        expires_at: item.expires_at || null,
        calories_per_serving: item.calories_per_serving,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
        servings_per_container: item.servings_per_container ?? 1,
        serving_size_label: item.serving_size_label || null,
        source: "receipt" as const,
      }));

      const { error: pantryErr } = await supabase
        .from("pantry_items")
        .insert(pantryRows);
      if (pantryErr) {
        throw new Error(pantryErr.message);
      }

      const priceHistoryRows = selectedItems
        .filter((i) => i.price !== null && i.price !== undefined)
        .map((item) => ({
          user_id: userId,
          receipt_id: insertedReceipt.id,
          normalized_name: normalizeItemNameForHistory(item.name),
          store_name: storeName.trim() || "Unknown Store",
          unit_price: item.price ?? 0,
          quantity: item.quantity || 1,
          unit: item.unit || "count",
          purchased_at: purchasedAt || today,
        }));

      if (priceHistoryRows.length > 0) {
        await supabase.from("item_price_history").insert(priceHistoryRows);
      }

      await refreshAll();
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save items.");
    } finally {
      setSaving(false);
    }
  }

  const selectedCount = items.filter((i) => i.selected).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold">Review Receipt Items</h2>
            <p className="text-xs text-slate-400">
              Uncheck non-food items or edit quantities & zones before saving.
            </p>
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
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-3 sm:col-span-1 space-y-1">
              <label className="text-[11px] text-slate-400">Store</label>
              <input
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="col-span-2 sm:col-span-1 space-y-1">
              <label className="text-[11px] text-slate-400">Purchase Date</label>
              <input
                type="date"
                value={purchasedAt}
                onChange={(e) => setPurchasedAt(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="col-span-1 space-y-1">
              <label className="text-[11px] text-slate-400">Total</label>
              <input
                type="number"
                step="0.01"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => (
              <div
                key={idx}
                className={`rounded-2xl border p-3 space-y-2.5 transition ${
                  item.selected
                    ? "bg-slate-950 border-slate-700"
                    : "bg-slate-950/40 border-slate-800/60 opacity-55"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateItem(idx, { selected: !item.selected })}
                    className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      item.selected
                        ? "bg-emerald-500 border-emerald-500 text-slate-950"
                        : "border-slate-700 bg-slate-900"
                    }`}
                  >
                    {item.selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>

                  <div className="flex-1 space-y-2">
                    <div className="flex gap-2">
                      <input
                        value={item.name}
                        onChange={(e) => updateItem(idx, { name: e.target.value })}
                        className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="$"
                        value={item.price ?? ""}
                        onChange={(e) =>
                          updateItem(idx, {
                            price: e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                        className="w-20 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-right"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      <input
                        type="number"
                        step="0.25"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(idx, { quantity: Number(e.target.value) || 1 })
                        }
                        className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-[11px]"
                      />
                      <input
                        value={item.unit}
                        onChange={(e) => updateItem(idx, { unit: e.target.value })}
                        className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-[11px]"
                      />
                      <select
                        value={item.location}
                        onChange={(e) =>
                          updateItem(idx, {
                            location: e.target.value as StorageLocation,
                          })
                        }
                        className="bg-slate-900 border border-slate-800 rounded-lg px-1.5 py-1.5 text-[11px]"
                      >
                        <option value="fridge">Fridge</option>
                        <option value="freezer">Freezer</option>
                        <option value="pantry">Pantry</option>
                      </select>
                      <input
                        type="date"
                        value={item.expires_at}
                        onChange={(e) =>
                          updateItem(idx, { expires_at: e.target.value })
                        }
                        className="bg-slate-900 border border-slate-800 rounded-lg px-1.5 py-1.5 text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
              {error}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-800 flex items-center gap-2.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleConfirmSave}
            className="flex-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Add {selectedCount} Item{selectedCount === 1 ? "" : "s"} to Pantry
          </button>
        </div>
      </div>
    </div>
  );
}
