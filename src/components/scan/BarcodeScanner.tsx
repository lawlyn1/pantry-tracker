"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Barcode, Camera, Check, Loader2, StopCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  addDaysToDate,
  getTodayIsoDate,
  type NormalizedBarcodeProduct,
} from "@/lib/utils/pantry";
import type { StorageLocation } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";

interface BarcodeScannerProps {
  userId: string;
}

export function BarcodeScanner({ userId }: BarcodeScannerProps) {
  const router = useRouter();
  const { refreshAll } = usePantryData();
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState<NormalizedBarcodeProduct | null>(null);

  // Editable fields for scanned product
  const [name, setName] = useState("");
  const [location, setLocation] = useState<StorageLocation>("pantry");
  const [quantity, setQuantity] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop errors if scanner wasn't active
      }
      scannerRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  async function lookupBarcode(code: string) {
    const clean = code.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setProduct(null);

    try {
      const res = await fetch(`/api/barcode/${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Barcode lookup failed.");
      }
      if (!json.found) {
        setError(
          `No Open Food Facts match found for barcode "${clean}". Try Food Photo or Manual Add.`
        );
        return;
      }

      const found = json.product as NormalizedBarcodeProduct;
      setProduct(found);
      setName(found.name);
      setLocation(found.location);
      setQuantity("1");
      setExpiresAt(
        addDaysToDate(getTodayIsoDate(), found.estimated_shelf_life_days)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to lookup barcode.");
    } finally {
      setLoading(false);
    }
  }

  async function startCamera() {
    setError(null);
    setScanning(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("barcode-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 140 },
        },
        (decodedText) => {
          void stopCamera();
          setManualCode(decodedText);
          void lookupBarcode(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setScanning(false);
      setError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Make sure you're on HTTPS and granted camera permission, or type the barcode below.`
          : "Could not start camera."
      );
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: insertErr } = await supabase.from("pantry_items").insert({
        user_id: userId,
        name: name.trim() || product.name,
        brand: product.brand,
        barcode: product.barcode,
        category: product.category,
        location,
        quantity: Math.max(0.25, Number(quantity) || 1),
        unit: "count",
        status: "in_stock",
        purchased_at: getTodayIsoDate(),
        expires_at: expiresAt || null,
        image_url: product.image_url,
        calories_per_serving: product.calories_per_serving,
        protein_g: product.protein_g,
        carbs_g: product.carbs_g,
        fat_g: product.fat_g,
        servings_per_container: product.servings_per_container,
        serving_size_label: product.serving_size_label,
        source: "barcode",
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
          <h2 className="text-base font-semibold">Scan Food Barcode (UPC / EAN)</h2>
          <p className="text-xs text-slate-400">
            Point your camera at a package barcode or type the digits to pull nutrition & macros automatically.
          </p>
        </div>

        <div
          id="barcode-reader"
          className={`w-full overflow-hidden rounded-xl bg-slate-950 border border-slate-800 ${
            scanning ? "min-h-[240px]" : "hidden"
          }`}
        />

        {!scanning ? (
          <button
            type="button"
            onClick={startCamera}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <Camera className="w-5 h-5" />
            Open Barcode Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="w-full py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 font-semibold text-xs flex items-center justify-center gap-2"
          >
            <StopCircle className="w-4 h-4" />
            Stop Camera
          </button>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupBarcode(manualCode);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Barcode className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Or enter barcode (e.g. 0049000006346)"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Lookup"}
          </button>
        </form>

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
            {error}
          </div>
        )}
      </div>

      {product && (
        <form
          onSubmit={handleSaveProduct}
          className="bg-slate-900 border border-emerald-500/35 rounded-2xl p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400">
              Product Found · {product.barcode}
            </span>
            {product.serving_size_label && (
              <span className="text-[11px] text-slate-400">
                Serving: {product.serving_size_label}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Zone</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as StorageLocation)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
              >
                <option value="fridge">Fridge</option>
                <option value="freezer">Freezer</option>
                <option value="pantry">Pantry</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Qty</label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Expires</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            <div>
              <p className="text-[10px] text-slate-400">Calories</p>
              <p className="text-xs font-bold">{product.calories_per_serving ?? "—"}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Protein</p>
              <p className="text-xs font-bold">{product.protein_g ?? "—"}g</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Carbs</p>
              <p className="text-xs font-bold">{product.carbs_g ?? "—"}g</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Fat</p>
              <p className="text-xs font-bold">{product.fat_g ?? "—"}g</p>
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
