"use client";

import { useState } from "react";
import { Barcode, Camera, PlusCircle, ReceiptText } from "lucide-react";
import { ReceiptScanner } from "./ReceiptScanner";
import { BarcodeScanner } from "./BarcodeScanner";
import { FoodPhotoScanner } from "./FoodPhotoScanner";
import { ManualAddForm } from "./ManualAddForm";

type ScanTab = "receipt" | "barcode" | "photo" | "manual";

const TABS: { id: ScanTab; label: string; icon: typeof ReceiptText }[] = [
  { id: "receipt", label: "Receipt", icon: ReceiptText },
  { id: "barcode", label: "Barcode", icon: Barcode },
  { id: "photo", label: "Food Photo", icon: Camera },
  { id: "manual", label: "Manual", icon: PlusCircle },
];

export function ScanHub({ userId }: { userId: string }) {
  const [tab, setTab] = useState<ScanTab>("receipt");

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Add & Scan Food</h1>
        <p className="text-xs text-slate-400">
          Import physical or online receipts, scan barcodes, or snap a food photo.
        </p>
      </header>

      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-2 px-1 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition ${
              tab === id
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "receipt" && <ReceiptScanner userId={userId} />}
      {tab === "barcode" && <BarcodeScanner userId={userId} />}
      {tab === "photo" && <FoodPhotoScanner userId={userId} />}
      {tab === "manual" && <ManualAddForm userId={userId} />}
    </div>
  );
}
