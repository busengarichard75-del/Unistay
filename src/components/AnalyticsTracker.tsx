// src/components/AnalyticsTracker.tsx
"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

// Analytics writes have been migrated to GA4 (see layout.tsx gtag config).
// Page views are auto-tracked by GA4's enhanced measurement — no Firestore writes.
// This component is kept as a placeholder in case client-side analytics is needed later.

export function AnalyticsTracker() {
  const pathname = usePathname();
  const { user } = useAuth();

  useEffect(() => {
    // GA4 auto-tracks page_view via gtag config in layout.tsx.
    // Firestore analytics_visits/analytics_events writes intentionally disabled
    // to stay within Firestore free tier quota.
    void pathname;
    void user;
  }, [pathname, user]);

  return null;
}