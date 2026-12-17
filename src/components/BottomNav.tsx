"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Refrigerator,
  Utensils,
  ScanLine,
  ReceiptText,
  Settings,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Pantry", icon: Refrigerator },
  { href: "/meals", label: "Meals", icon: Utensils },
  { href: "/scan", label: "Scan", icon: ScanLine, primary: true },
  { href: "/receipts", label: "Receipts", icon: ReceiptText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pb-safe">
      <div className="mx-auto max-w-xl grid grid-cols-5 items-center h-16 px-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon, primary }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);

          if (primary) {
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className="flex flex-col items-center justify-center -mt-4"
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition ${
                    active
                      ? "bg-emerald-400 text-slate-950 ring-4 ring-emerald-500/25"
                      : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  }`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <span
                  className={`text-[11px] mt-1 font-medium ${
                    active ? "text-emerald-400" : "text-slate-300"
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={href}
              href={href}
              prefetch={true}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                active
                  ? "text-emerald-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] mt-1 font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
