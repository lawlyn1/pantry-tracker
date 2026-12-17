"use client";

import { useState } from "react";
import { Camera, FileText, Loader2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ParsedReceipt } from "@/lib/schemas/ai";
import type { ReceiptSourceType } from "@/types/database";
import { ReceiptReviewModal } from "./ReceiptReviewModal";

interface ReceiptScannerProps {
  userId: string;
}

export function ReceiptScanner({ userId }: ReceiptScannerProps) {
  const [sourceType, setSourceType] =
    useState<ReceiptSourceType>("physical_photo");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedReceipt, setParsedReceipt] = useState<ParsedReceipt | null>(null);
  const [storagePath, setStoragePath] = useState<string | null>(null);

  async function processFile(file: File, detectedSource: ReceiptSourceType) {
    setError(null);
    setLoading(true);
    setSourceType(detectedSource);

    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `${userId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("receipts")
        .upload(filePath, file, { upsert: false });

      if (uploadErr) {
        console.warn("Storage upload skipped:", uploadErr.message);
      }

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/scan/receipt", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to extract receipt.");
      }

      setStoragePath(uploadErr ? null : filePath);
      setParsedReceipt(json.receipt as ParsedReceipt);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not analyze receipt."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
    hint: ReceiptSourceType
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const finalSource: ReceiptSourceType =
      file.type === "application/pdf" ? "online_pdf" : hint;
    processFile(file, finalSource);
    e.target.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Import Physical or Online Receipt</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Take a photo of a paper grocery receipt, or upload a screenshot or PDF of an online order (Instacart, Amazon Fresh, Walmart, etc.).
          </p>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
            <div>
              <p className="text-sm font-medium">Reading receipt with AI...</p>
              <p className="text-xs text-slate-400">
                Expanding item names, estimating shelf life & macros
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="cursor-pointer rounded-2xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/15 p-4 flex flex-col items-center justify-center gap-2 text-center transition">
              <Camera className="w-7 h-7 text-emerald-400" />
              <span className="text-sm font-semibold text-emerald-200">
                Take Receipt Photo
              </span>
              <span className="text-[11px] text-slate-400">
                Physical paper receipt via camera
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileChange(e, "physical_photo")}
              />
            </label>

            <label className="cursor-pointer rounded-2xl border border-slate-700 bg-slate-950 hover:bg-slate-800/60 p-4 flex flex-col items-center justify-center gap-2 text-center transition">
              <div className="flex items-center gap-1.5 text-slate-200">
                <Upload className="w-6 h-6 text-sky-400" />
                <FileText className="w-6 h-6 text-sky-400" />
              </div>
              <span className="text-sm font-semibold text-slate-100">
                Upload Screenshot / PDF
              </span>
              <span className="text-[11px] text-slate-400">
                Online order confirmation image or PDF
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => handleFileChange(e, "online_screenshot")}
              />
            </label>
          </div>
        )}

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
            {error}
          </div>
        )}
      </div>

      {parsedReceipt && (
        <ReceiptReviewModal
          receipt={parsedReceipt}
          sourceType={sourceType}
          storagePath={storagePath}
          userId={userId}
          onClose={() => setParsedReceipt(null)}
        />
      )}
    </div>
  );
}
