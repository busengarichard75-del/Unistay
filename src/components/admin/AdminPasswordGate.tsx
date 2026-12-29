// src/components/admin/AdminPasswordGate.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { verifyAdminPassword, hasRealPassword } from "@/services/adminGateService";

const SESSION_KEY = "pezazm_admin_gate_verified";

export function AdminPasswordGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [verified, setVerified] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!user || !isAdminEmail(user.email)) {
      router.push("/");
      return;
    }
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        setVerified(true);
      }
    } catch {
      // ignore
    }
    setChecked(true);
  }, [user, isLoading, router]);

  useEffect(() => {
    if (verified || !checked) return;
    hasRealPassword()
      .then((has) => setNeedsSetup(!has))
      .catch(() => {});
  }, [verified, checked]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const ok = await verifyAdminPassword(pin);
      if (ok) {
        try {
          sessionStorage.setItem(SESSION_KEY, "1");
        } catch {}
        setVerified(true);
      } else {
        setError("Incorrect password.");
        setPin("");
      }
    } catch {
      setError("Verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading || !checked) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="animate-pulse h-8 w-48 rounded bg-gray-700" />
      </div>
    );
  }

  if (!user || !isAdminEmail(user.email)) return null;

  if (!verified) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-gray-900/50 rounded-2xl border border-gray-800 p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <Shield size={28} className="text-blue-400" />
            <h2 className="text-xl font-bold text-white">Admin Access</h2>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Password
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-lg bg-gray-800 border border-gray-700 px-4 py-3 text-center text-lg text-white placeholder-gray-500 outline-none focus:border-blue-500"
                placeholder="Enter admin password"
                autoFocus
              />
              {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={pin.length === 0 || submitting}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "Checking..." : "Unlock"}
            </button>
          </form>
          {needsSetup && (
            <p className="mt-3 text-[11px] text-amber-400 text-center">
              Still using the default PIN — set a real password in /admin →
              Security.
            </p>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}