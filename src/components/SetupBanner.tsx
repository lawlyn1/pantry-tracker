import { AlertTriangle } from "lucide-react";

export function SetupBanner() {
  return (
    <div className="m-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200 space-y-2">
      <div className="flex items-center gap-2 font-semibold text-amber-300">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>Supabase & Gemini Setup Required</span>
      </div>
      <p className="text-xs text-amber-100/80 leading-relaxed">
        Add <code className="bg-slate-900 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
        <code className="bg-slate-900 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, and{" "}
        <code className="bg-slate-900 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> to{" "}
        <code className="bg-slate-900 px-1.5 py-0.5 rounded">.env.local</code> (or your Vercel project settings) and run{" "}
        <code className="bg-slate-900 px-1.5 py-0.5 rounded">supabase/migrations/0001_initial_schema.sql</code> in Supabase SQL Editor.
      </p>
    </div>
  );
}
