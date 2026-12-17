"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type {
  ItemPriceHistory,
  MealPlan,
  PantryItem,
  Profile,
  Receipt,
} from "@/types/database";

interface AuthUserSummary {
  id: string;
  email: string;
}

interface PantryDataContextValue {
  isConfigured: boolean;
  loading: boolean;
  user: AuthUserSummary | null;
  profile: Profile | null;
  pantryItems: PantryItem[];
  meals: MealPlan[];
  receipts: Receipt[];
  priceHistory: ItemPriceHistory[];
  setProfile: React.Dispatch<React.SetStateAction<Profile | null>>;
  setPantryItems: React.Dispatch<React.SetStateAction<PantryItem[]>>;
  setMeals: React.Dispatch<React.SetStateAction<MealPlan[]>>;
  setReceipts: React.Dispatch<React.SetStateAction<Receipt[]>>;
  setPriceHistory: React.Dispatch<React.SetStateAction<ItemPriceHistory[]>>;
  refreshAll: () => Promise<void>;
}

const PantryDataContext = createContext<PantryDataContextValue | null>(null);

export function PageLoadingSkeleton() {
  return (
    <div className="px-4 pt-5 pb-6 space-y-4 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-36 rounded-xl bg-slate-800" />
          <div className="h-3 w-24 rounded-lg bg-slate-900" />
        </div>
        <div className="h-9 w-24 rounded-xl bg-slate-800" />
      </div>
      <div className="h-11 w-full rounded-2xl bg-slate-900" />
      <div className="h-11 w-full rounded-2xl bg-slate-900" />
      <div className="space-y-2.5">
        <div className="h-24 w-full rounded-2xl bg-slate-900" />
        <div className="h-24 w-full rounded-2xl bg-slate-900" />
        <div className="h-24 w-full rounded-2xl bg-slate-900" />
      </div>
    </div>
  );
}

export function PantryDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isConfigured } = getSupabaseConfig();

  const [loading, setLoading] = useState(isConfigured);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [meals, setMeals] = useState<MealPlan[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [priceHistory, setPriceHistory] = useState<ItemPriceHistory[]>([]);

  const fetchAllForUser = useCallback(async (userId: string) => {
    const supabase = createClient();
    const [
      { data: profileData },
      { data: itemsData },
      { data: mealsData },
      { data: receiptsData },
      { data: historyData },
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("pantry_items")
        .select("*")
        .eq("user_id", userId)
        .neq("status", "consumed")
        .order("expires_at", { ascending: true, nullsFirst: false }),
      supabase
        .from("meal_plans")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("receipts")
        .select("*")
        .eq("user_id", userId)
        .order("purchased_at", { ascending: false }),
      supabase
        .from("item_price_history")
        .select("*")
        .eq("user_id", userId)
        .order("purchased_at", { ascending: false })
        .limit(200),
    ]);

    setProfile((profileData as Profile | null) ?? null);
    setPantryItems((itemsData ?? []) as PantryItem[]);
    setMeals((mealsData ?? []) as MealPlan[]);
    setReceipts((receiptsData ?? []) as Receipt[]);
    setPriceHistory((historyData ?? []) as ItemPriceHistory[]);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!isConfigured) return;
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await fetchAllForUser(session.user.id);
  }, [fetchAllForUser, isConfigured]);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const supabase = createClient();

    async function init() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!mounted) return;

        if (session?.user) {
          setUser({ id: session.user.id, email: session.user.email ?? "" });
          await fetchAllForUser(session.user.id);
        } else {
          setUser(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        setUser(null);
        setProfile(null);
        setPantryItems([]);
        setMeals([]);
        setReceipts([]);
        setPriceHistory([]);
        setLoading(false);
        if (pathname !== "/login") {
          router.replace("/login");
        }
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        setUser({ id: session.user.id, email: session.user.email ?? "" });
        void fetchAllForUser(session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchAllForUser, isConfigured, pathname, router]);

  const value = useMemo<PantryDataContextValue>(
    () => ({
      isConfigured,
      loading,
      user,
      profile,
      pantryItems,
      meals,
      receipts,
      priceHistory,
      setProfile,
      setPantryItems,
      setMeals,
      setReceipts,
      setPriceHistory,
      refreshAll,
    }),
    [
      isConfigured,
      loading,
      user,
      profile,
      pantryItems,
      meals,
      receipts,
      priceHistory,
      refreshAll,
    ]
  );

  return (
    <PantryDataContext.Provider value={value}>
      {children}
    </PantryDataContext.Provider>
  );
}

export function usePantryData() {
  const ctx = useContext(PantryDataContext);
  if (!ctx) {
    throw new Error("usePantryData must be used inside PantryDataProvider.");
  }
  return ctx;
}
