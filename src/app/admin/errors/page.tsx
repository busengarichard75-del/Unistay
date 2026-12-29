// src/app/admin/errors/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { toast } from "sonner";
import {
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Trash2,
  ChevronDown,
  User as UserIcon,
  Bug,
} from "lucide-react";

interface ErrorLog {
  id: string;
  fingerprint: string;
  message: string;
  stack: string | null;
  name: string | null;
  url: string;
  userAgent: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
  userIds: string[];
  resolved: boolean;
  resolvedAt: number | null;
  resolvedBy: string | null;
}

type Range = "24h" | "7d" | "30d" | "all";
type Show = "unresolved" | "all" | "resolved";

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function AdminErrorsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const isAdmin = user ? isAdminEmail(user.email) : false;

  const [errors, setErrors] = useState<ErrorLog[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [range, setRange] = useState<Range>("7d");
  const [show, setShow] = useState<Show>("unresolved");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!user || !isAdmin) {
      router.push("/");
      return;
    }
    loadErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLoading, isAdmin]);

  async function loadErrors() {
    setIsFetching(true);
    try {
      const q = query(
        collection(db, "errorLogs"),
        orderBy("lastSeen", "desc"),
        limit(200)
      );
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as ErrorLog[];
      setErrors(items);
    } catch (err) {
      console.error("Failed to load errors:", err);
      toast.error("Failed to load errors");
    } finally {
      setIsFetching(false);
    }
  }

  async function markResolved(id: string) {
    try {
      await updateDoc(doc(db, "errorLogs", id), {
        resolved: true,
        resolvedAt: Date.now(),
        resolvedBy: user?.email || "admin",
      });
      setErrors((prev) =>
        prev.map((e) => (e.id === id ? { ...e, resolved: true } : e))
      );
      toast.success("Marked as resolved");
    } catch {
      toast.error("Failed to update");
    }
  }

  async function markUnresolved(id: string) {
    try {
      await updateDoc(doc(db, "errorLogs", id), {
        resolved: false,
        resolvedAt: null,
        resolvedBy: null,
      });
      setErrors((prev) =>
        prev.map((e) => (e.id === id ? { ...e, resolved: false } : e))
      );
      toast.success("Reopened");
    } catch {
      toast.error("Failed to update");
    }
  }

  async function deleteError(id: string) {
    if (!confirm("Delete this error log permanently?")) return;
    try {
      await deleteDoc(doc(db, "errorLogs", id));
      setErrors((prev) => prev.filter((e) => e.id !== id));
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const cutoff = useMemo(() => {
    const now = Date.now();
    if (range === "24h") return now - 86400000;
    if (range === "7d") return now - 7 * 86400000;
    if (range === "30d") return now - 30 * 86400000;
    return 0;
  }, [range]);

  const filtered = useMemo(() => {
    return errors.filter((e) => {
      if (e.lastSeen < cutoff) return false;
      if (show === "unresolved" && e.resolved) return false;
      if (show === "resolved" && !e.resolved) return false;
      return true;
    });
  }, [errors, cutoff, show]);

  const counts = useMemo(
    () => ({
      total: filtered.length,
      unresolved: filtered.filter((e) => !e.resolved).length,
      totalOccurrences: filtered.reduce((sum, e) => sum + (e.count || 0), 0),
    }),
    [filtered]
  );

  if (isLoading || isFetching) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <div className="text-center">
          <RefreshCw
            size={24}
            className="animate-spin text-gray-400 mx-auto mb-2"
          />
          <p className="text-sm text-gray-500">Loading errors...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6 pb-20">
      <div className="mx-auto w-full max-w-5xl px-4">
        <button
          onClick={() => router.back()}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-primary)]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        {/* Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-red-600 via-rose-600 to-pink-600 p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Bug size={28} />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-extrabold sm:text-2xl">
                Error Monitor
              </h1>
              <p className="mt-1 max-w-lg text-sm text-white/90">
                Every unhandled error across the site. Grouped by pattern. Mark
                resolved once fixed.
              </p>
            </div>
            <button
              onClick={loadErrors}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm hover:bg-white/30 self-start"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(["24h", "7d", "30d", "all"] as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                range === r
                  ? "bg-[var(--nexora-primary)] text-white"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {r === "24h"
                ? "Last 24h"
                : r === "7d"
                ? "Last 7d"
                : r === "30d"
                ? "Last 30d"
                : "All"}
            </button>
          ))}

          <div className="ml-auto flex gap-2">
            {(["unresolved", "resolved", "all"] as Show[]).map((s) => (
              <button
                key={s}
                onClick={() => setShow(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  show === s
                    ? "bg-gray-900 text-white"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {s === "unresolved"
                  ? "Unresolved"
                  : s === "resolved"
                  ? "Resolved"
                  : "All"}
              </button>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-2xl font-extrabold text-gray-900">
              {counts.total}
            </p>
            <p className="text-[11px] font-medium text-gray-500 mt-0.5">
              Unique patterns
            </p>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
            <p className="text-2xl font-extrabold text-red-700">
              {counts.unresolved}
            </p>
            <p className="text-[11px] font-medium text-red-600 mt-0.5">
              Unresolved
            </p>
          </div>
          <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 shadow-sm">
            <p className="text-2xl font-extrabold text-orange-700">
              {counts.totalOccurrences}
            </p>
            <p className="text-[11px] font-medium text-orange-600 mt-0.5">
              Total occurrences
            </p>
          </div>
        </div>

        {/* Error list */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-gray-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">All clear</h3>
            <p className="mt-1 text-sm text-gray-500">
              No errors matching your filters.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {filtered.map((e) => {
              const expanded = expandedId === e.id;
              return (
                <div
                  key={e.id}
                  className={`rounded-2xl border bg-white shadow-sm ${
                    e.resolved ? "border-gray-200 opacity-70" : "border-red-200"
                  }`}
                >
                  <button
                    onClick={() => setExpandedId(expanded ? null : e.id)}
                    className="flex w-full items-start gap-3 p-4 text-left hover:bg-gray-50/50"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        e.resolved
                          ? "bg-gray-100 text-gray-400"
                          : "bg-red-100 text-red-600"
                      }`}
                    >
                      {e.resolved ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <AlertTriangle size={18} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {e.resolved && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            RESOLVED
                          </span>
                        )}
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                          ×{e.count}
                        </span>
                        <span className="ml-auto text-[11px] text-gray-400">
                          {timeAgo(e.lastSeen)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold text-gray-900">
                        {e.message}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-gray-500">
                        {e.url}
                      </p>
                    </div>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-gray-400 transition-transform ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {expanded && (
                    <div className="border-t border-gray-100 p-4 space-y-3">
                      {e.stack && (
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                            Stack trace
                          </p>
                          <pre className="overflow-x-auto rounded-lg bg-gray-900 p-3 text-[10px] text-gray-100 font-mono whitespace-pre-wrap break-all">
                            {e.stack}
                          </pre>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                        <div className="rounded-lg bg-gray-50 p-2">
                          <p className="text-[10px] uppercase text-gray-400">
                            First seen
                          </p>
                          <p className="font-semibold text-gray-900">
                            {new Date(e.firstSeen).toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2">
                          <p className="text-[10px] uppercase text-gray-400">
                            Last seen
                          </p>
                          <p className="font-semibold text-gray-900">
                            {new Date(e.lastSeen).toLocaleString()}
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2 sm:col-span-2">
                          <p className="text-[10px] uppercase text-gray-400">
                            User agent
                          </p>
                          <p className="font-mono text-[10px] text-gray-700 break-all">
                            {e.userAgent}
                          </p>
                        </div>
                      </div>

                      {e.userIds.length > 0 && (
                        <div className="flex items-start gap-2 text-xs">
                          <UserIcon
                            size={14}
                            className="text-gray-400 shrink-0 mt-0.5"
                          />
                          <div>
                            <p className="font-semibold text-gray-600">
                              Affected users ({e.userIds.length}):
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-gray-500">
                              {e.userIds.join(", ")}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-2">
                        {e.resolved ? (
                          <button
                            onClick={() => markUnresolved(e.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200"
                          >
                            Reopen
                          </button>
                        ) : (
                          <button
                            onClick={() => markResolved(e.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 size={12} /> Mark Resolved
                          </button>
                        )}

                        <button
                          onClick={() => deleteError(e.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}