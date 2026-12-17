"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LogOut, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { usePantryData } from "@/components/PantryDataProvider";

export function SettingsForm({
  userId,
  userEmail,
}: {
  userId: string;
  userEmail: string;
}) {
  const router = useRouter();
  const { profile, setProfile } = usePantryData();
  const [calories, setCalories] = useState(
    String(profile?.daily_calories_target ?? 2000)
  );
  const [protein, setProtein] = useState(
    String(profile?.daily_protein_g ?? 150)
  );
  const [carbs, setCarbs] = useState(String(profile?.daily_carbs_g ?? 200));
  const [fat, setFat] = useState(String(profile?.daily_fat_g ?? 65));
  const [expDays, setExpDays] = useState(
    String(profile?.expiring_soon_days ?? 3)
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setCalories(String(profile.daily_calories_target));
    setProtein(String(profile.daily_protein_g));
    setCarbs(String(profile.daily_carbs_g));
    setFat(String(profile.daily_fat_g));
    setExpDays(String(profile.expiring_soon_days));
  }, [profile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const payload = {
        id: userId,
        daily_calories_target: Math.max(500, Number(calories) || 2000),
        daily_protein_g: Math.max(0, Number(protein) || 150),
        daily_carbs_g: Math.max(0, Number(carbs) || 200),
        daily_fat_g: Math.max(0, Number(fat) || 65),
        expiring_soon_days: Math.min(30, Math.max(1, Number(expDays) || 3)),
      };
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .upsert(payload)
        .select("*")
        .single();
      if (data) {
        setProfile(data as Profile);
      }
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-slate-400">Signed in as {userEmail}</p>
      </header>

      <form
        onSubmit={handleSave}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4"
      >
        <h2 className="text-sm font-semibold">Daily Macro & Alert Targets</h2>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Calories (kcal)</label>
            <input
              type="number"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Protein (g)</label>
            <input
              type="number"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Carbs (g)</label>
            <input
              type="number"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">Fat (g)</label>
            <input
              type="number"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-slate-400">
            Expiring Soon Warning Window (days)
          </label>
          <input
            type="number"
            min="1"
            max="30"
            value={expDays}
            onChange={(e) => setExpDays(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : saved ? (
            <Check className="w-4 h-4" />
          ) : null}
          {saved ? "Saved!" : "Save Preferences"}
        </button>
      </form>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Smartphone className="w-4 h-4 text-emerald-400" />
          <span>Install on Your Phone (PWA)</span>
        </div>
        <ul className="text-xs text-slate-400 space-y-1.5 list-disc pl-4">
          <li>
            <strong className="text-slate-200">iPhone (Safari):</strong> Tap the Share button, then choose <em>Add to Home Screen</em>.
          </li>
          <li>
            <strong className="text-slate-200">Android (Chrome):</strong> Tap the 3-dot menu, then choose <em>Install app</em> or <em>Add to Home screen</em>.
          </li>
        </ul>
      </div>

      <button
        type="button"
        onClick={handleSignOut}
        className="w-full py-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
}
