"use client";

import { useEffect, useState } from "react";
import { ExternalLink, FileText, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils/pantry";
import type { PantryItem, Receipt } from "@/types/database";

interface ReceiptDetailModalProps {
  receipt: Receipt;
  items: PantryItem[];
  onClose: () => void;
}

export function ReceiptDetailModal({
  receipt,
  items,
  onClose,
}: ReceiptDetailModalProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);

  useEffect(() => {
    if (!receipt.storage_path) return;
    let active = true;
    setLoadingUrl(true);

    const supabase = createClient();
    supabase.storage
      .from("receipts")
      .createSignedUrl(receipt.storage_path, 300)
      .then(({ data }) => {
        if (active && data?.signedUrl) {
          setSignedUrl(data.signedUrl);
        }
      })
      .finally(() => {
        if (active) setLoadingUrl(false);
      });

    return () => {
      active = false;
    };
  }, [receipt.storage_path]);

  const isPdf = receipt.source_type === "online_pdf" || receipt.storage_path?.toLowerCase().endsWith(".pdf");

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[90dvh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold">{receipt.store_name}</h2>
            <p className="text-xs text-slate-400">
              {receipt.purchased_at} ·{" "}
              {formatCurrency(receipt.total_amount, receipt.currency)}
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
          {receipt.storage_path && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Original Receipt
                </span>
                {signedUrl && (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                  >
                    Open Full Size
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {loadingUrl ? (
                <div className="py-6 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
                </div>
              ) : signedUrl ? (
                isPdf ? (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-sky-300"
                  >
                    <FileText className="w-5 h-5 shrink-0" />
                    Tap to view PDF receipt
                  </a>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={signedUrl}
                    alt={`${receipt.store_name} receipt`}
                    className="w-full max-h-64 object-contain rounded-xl bg-black/30"
                  />
                )
              ) : (
                <p className="text-xs text-slate-500">Preview unavailable.</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-300">
              Imported Items ({items.length})
            </h3>
            {items.length === 0 ? (
              <p className="text-xs text-slate-500">
                No linked pantry items found.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-950">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-slate-100">{item.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.quantity} {item.unit} · {item.location}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-slate-200">
                      {formatCurrency(item.purchase_price, receipt.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
