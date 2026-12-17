"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SetupBanner } from "@/components/SetupBanner";
import {
  PageLoadingSkeleton,
  usePantryData,
} from "@/components/PantryDataProvider";
import { MealsDashboard } from "@/components/meals/MealsDashboard";

function MealsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isConfigured, loading, user } = usePantryData();

  useEffect(() => {
    if (isConfigured && !loading && !user) {
      router.replace("/login");
    }
  }, [isConfigured, loading, user, router]);

  if (!isConfigured) {
    return <SetupBanner />;
  }

  if (loading || !user) {
    return <PageLoadingSkeleton />;
  }

  return (
    <MealsDashboard
      userId={user.id}
      initialFocusExpiring={searchParams.get("expiring") === "1"}
    />
  );
}

export default function MealsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <MealsPageInner />
    </Suspense>
  );
}
