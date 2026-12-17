"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ReceiptText, Search, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/utils/pantry";
import type { Receipt } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";
import { ReceiptDetailModal } from "./ReceiptDetailModal";

const StoreSpendChart = dynamic(
  () => import("./StoreSpendChart").then((mod) => mod.StoreSpendChart),
  {
    ssr: false,
    loading: () => (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 h-56 animate-pulse" />
    ),
  }
);

export function ReceiptsDashboard() {
  const { receipts, pantryItems, priceHistory } = usePantryData();
  const [tab, setTab] = useState<"archive" | "prices">("archive");
  const [search, setSearch] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthReceipts = useMemo(
    () => receipts.filter((r) => r.purchased_at.startsWith(currentMonth)),
    [receipts, currentMonth]
  );

  const monthlySpend = useMemo(
    () =>
      monthReceipts.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0),
    [monthReceipts]
  );

  const avgBasket =
    receipts.length > 0
      ? receipts.reduce((s, r) => s + (Number(r.total_amount) || 0), 0) /
        receipts.length
      : 0;

  const storeChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of receipts) {
      const store = r.store_name || "Unknown";
      map.set(store, (map.get(store) ?? 0) + (Number(r.total_amount) || 0));
    }
    return Array.from(map.entries())
      .map(([store, total]) => ({
        store: store.length > 14 ? `${store.slice(0, 12)}..` : store,
        total: Math.round(total * 100) / 100,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [receipts]);

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        r.store_name.toLowerCase().includes(q) ||
        r.purchased_at.includes(q)
    );
  }, [receipts, search]);

  const filteredPrices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return priceHistory.slice(0, 40);
    return priceHistory.filter(
      (p) =>
        p.normalized_name.includes(q) ||
        p.store_name.toLowerCase().includes(q)
    );
  }, [priceHistory, search]);

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Receipts & Spend</h1>
          <p className="text-xs text-slate-400">
            {receipts.length} saved receipt{receipts.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          href="/scan"
          prefetch={true}
          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400"
        >
          + Scan Receipt
        </Link>
      </header>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
          <p className="text-[11px] text-slate-400">This Month</p>
          <p className="text-base font-bold text-emerald-400 mt-0.5">
            {formatCurrency(monthlySpend)}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
          <p className="text-[11px] text-slate-400">Trips (Month)</p>
          <p className="text-base font-bold mt-0.5">{monthReceipts.length}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
          <p className="text-[11px] text-slate-400">Avg Basket</p>
          <p className="text-base font-bold mt-0.5">
            {formatCurrency(avgBasket)}
          </p>
        </div>
      </div>

      {storeChartData.length > 0 && <StoreSpendChart data={storeChartData} />}

      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setTab("archive")}
          className={`py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 ${
            tab === "archive"
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-400"
          }`}
        >
          <ReceiptText className="w-3.5 h-3.5" />
          Receipt Archive
        </button>
        <button
          type="button"
          onClick={() => setTab("prices")}
          className={`py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 ${
            tab === "prices"
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-400"
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Price History
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            tab === "archive"
              ? "Search store or date..."
              : "Search item name or store..."
          }
          className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
        />
      </div>

      {tab === "archive" ? (
        filteredReceipts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-500">
            No receipts yet. Scan a physical or online receipt to see it here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredReceipts.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedReceipt(r)}
                className="w-full text-left bg-slate-900 hover:bg-slate-800/70 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-3 transition"
              >
                <div>
                  <h3 className="font-semibold text-sm text-slate-100">
                    {r.store_name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {r.purchased_at} · {r.source_type.replace("_", " ")}
                  </p>
                </div>
                <span className="text-sm font-bold tabular-nums text-emerald-400">
                  {formatCurrency(r.total_amount, r.currency)}
                </span>
              </button>
            ))}
          </div>
        )
      ) : filteredPrices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-xs text-slate-500">
          No item price history recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900">
          {filteredPrices.map((p) => (
            <div
              key={p.id}
              className="p-3.5 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-medium capitalize text-slate-100">
                  {p.normalized_name}
                </p>
                <p className="text-[11px] text-slate-400">
                  {p.store_name} · {p.purchased_at}
                </p>
              </div>
              <span className="font-semibold tabular-nums text-emerald-400">
                {formatCurrency(p.unit_price)}
              </span>
            </div>
          ))}
        </div>
      )}

      {selectedReceipt && (
        <ReceiptDetailModal
          receipt={selectedReceipt}
          items={pantryItems.filter((i) => i.receipt_id === selectedReceipt.id)}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
