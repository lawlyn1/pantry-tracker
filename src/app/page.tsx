"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SetupBanner } from "@/components/SetupBanner";
import {
  PageLoadingSkeleton,
  usePantryData,
} from "@/components/PantryDataProvider";
import { PantryDashboard } from "@/components/pantry/PantryDashboard";

export default function HomePage() {
  const router = useRouter();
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

  return <PantryDashboard userId={user.id} />;
}
