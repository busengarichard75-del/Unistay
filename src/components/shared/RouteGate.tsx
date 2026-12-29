// src/components/shared/RouteGate.tsx
"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  useFeatureFlags,
  useFeatureFlagsLoading,
} from "@/components/providers/FeatureFlagsProvider";
import { getFeatureForPath } from "@/lib/featureFlags";
import { Wrench, Home as HomeIcon } from "lucide-react";

export function RouteGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const flags = useFeatureFlags();
  const isLoading = useFeatureFlagsLoading();

  // While loading, don't block — prevents flash of "unavailable"
  if (isLoading) return <>{children}</>;

  const featureId = getFeatureForPath(pathname || "");
  if (!featureId) return <>{children}</>;
  if (flags[featureId]) return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--nexora-surface)] px-4">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <Wrench size={28} />
        </div>
        <h1 className="text-xl font-bold text-[var(--nexora-navy)]">
          Temporarily Unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          This part of pezazm is offline for maintenance. We&apos;re working on
          it and will be back shortly.
        </p>
        <p className="mt-3 text-xs text-gray-400">
          If this lasts longer than expected, contact us on +260 771 319 817.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--nexora-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--nexora-primary-hover)]"
        >
          <HomeIcon size={16} />
          Back to Home
        </Link>
      </div>
    </div>
  );
}