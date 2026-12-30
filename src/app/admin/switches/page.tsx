// src/app/admin/switches/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { toast } from "sonner";
import {
  FEATURE_META,
  FeatureFlags,
  DEFAULT_FEATURES,
  readFlagsFromSettings,
} from "@/lib/featureFlags";
import {
  ArrowLeft,
  Power,
  RefreshCw,
  ShieldAlert,
  Clock,
} from "lucide-react";
import { AdminPasswordGate } from "@/components/admin/AdminPasswordGate";

function AdminSwitchesPageInner() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const isAdmin = user ? isAdminEmail(user.email) : false;

  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FEATURES);
  const [isLoadingFlags, setIsLoadingFlags] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [lastUpdatedBy, setLastUpdatedBy] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!user || !isAdmin) {
      router.push("/");
      return;
    }
    const unsub = onSnapshot(doc(db, "settings", "main"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setFlags(readFlagsFromSettings(data));
        setLastUpdated(data?.featuresUpdatedAt || null);
        setLastUpdatedBy(data?.featuresUpdatedBy || null);
      } else {
        setFlags(DEFAULT_FEATURES);
      }
      setIsLoadingFlags(false);
    });
    return () => unsub();
  }, [user, isLoading, isAdmin, router]);

  async function toggle(id: keyof FeatureFlags) {
    const current = flags[id];
    const action = current ? "TURN OFF" : "TURN ON";
    if (
      !confirm(
        `${action} ${id}?\n\n${
          current
            ? "This will hide the feature and block its routes."
            : "This will restore the feature immediately."
        }`
      )
    ) {
      return;
    }
    setBusyId(id);
    try {
      // ⭐ FIX: setDoc does NOT parse dot notation — it would create a literal
      // field named "features.marketplace". Write a real nested object instead;
      // { merge: true } deep-merges the features map and keeps sibling flags.
      await setDoc(
        doc(db, "settings", "main"),
        {
          features: { [id]: !current },
          featuresUpdatedAt: Date.now(),
          featuresUpdatedBy: user?.email || "admin",
        },
        { merge: true }
      );
      toast.success(`${id} ${!current ? "ENABLED" : "DISABLED"}`);
    } catch (err) {
      console.error("Toggle failed:", err);
      toast.error("Failed to update switch");
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading || isLoadingFlags) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <div className="text-center">
          <RefreshCw
            size={24}
            className="animate-spin text-gray-400 mx-auto mb-2"
          />
          <p className="text-sm text-gray-500">Loading switches...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6 pb-20">
      <div className="mx-auto w-full max-w-3xl px-4">
        <button
          onClick={() => router.back()}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-primary)]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-black p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm">
              <Power size={28} className="text-amber-400" />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-extrabold sm:text-2xl">
                Feature Switches
              </h1>
              <p className="mt-1 max-w-lg text-sm text-white/80">
                Emergency kill switches. Toggle off a feature → users
                immediately see an offline message instead of a broken page. No
                deploy needed.
              </p>
            </div>
          </div>
          {lastUpdated && (
            <div className="relative z-10 mt-4 flex items-center gap-2 text-[11px] text-white/60">
              <Clock size={12} />
              Last updated {new Date(lastUpdated).toLocaleString()}
              {lastUpdatedBy ? ` by ${lastUpdatedBy}` : ""}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-600" />
          <p className="leading-relaxed">
            <strong>Use with care:</strong> turning off a feature immediately
            hides it from all users (including you). Admins can always reach
            these switches — they&apos;re never disabled.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {FEATURE_META.map((meta) => {
            const enabled = flags[meta.id];
            const busy = busyId === meta.id;
            return (
              <div
                key={meta.id}
                className={`rounded-2xl border-2 bg-white p-4 shadow-sm transition-all ${
                  enabled
                    ? "border-emerald-200"
                    : "border-red-300 bg-red-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl ${
                      enabled ? "bg-emerald-50" : "bg-red-100"
                    }`}
                  >
                    {meta.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-gray-900">
                        {meta.label}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          enabled
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {enabled ? "LIVE" : "OFFLINE"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-gray-600">
                      {meta.description}
                    </p>
                  </div>
                  <button
                    onClick={() => toggle(meta.id)}
                    disabled={busy}
                    className={`relative ml-2 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                      enabled ? "bg-emerald-500" : "bg-gray-300"
                    }`}
                    aria-label={`Toggle ${meta.label}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        enabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs text-blue-900">
          <p className="font-semibold mb-1">How it works</p>
          <ul className="space-y-1 text-blue-800/90">
            <li>
              • Off → route shows &ldquo;Temporarily Unavailable&rdquo; page,
              nav link hidden
            </li>
            <li>• On → feature returns instantly, no deploy needed</li>
            <li>• Admin routes (/admin/*) are never blocked</li>
            <li>• Changes apply to all users within ~1 second</li>
          </ul>
        </div>
      </div>
    </main>
  );
}

export default function AdminSwitchesPage() {
  return (
    <AdminPasswordGate>
      <AdminSwitchesPageInner />
    </AdminPasswordGate>
  );
}