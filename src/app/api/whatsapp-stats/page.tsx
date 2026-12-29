// src/app/admin/whatsapp-stats/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  collection, query, orderBy, limit, getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { toast } from "sonner";
import {
  ArrowLeft,
  MessageCircle,
  RefreshCw,
  Users,
  TrendingUp,
  Clock,
  Home,
  Wrench,
  ShoppingBag,
  ExternalLink,
} from "lucide-react";

interface ClickLog {
  id: string;
  kind: "product" | "service";
  listingId: string;
  listingTitle: string;
  listingPrice: number | null;
  listingCategory: string | null;
  ownerId: string | null;
  ownerName: string | null;
  universityId: string | null;
  visitorId: string;
  userId: string | null;
  clickedAt: number;
}

type RangeKey = "7d" | "30d" | "all";

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function WhatsAppStatsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const isAdmin = user ? isAdminEmail(user.email) : false;

  const [logs, setLogs] = useState<ClickLog[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [range, setRange] = useState<RangeKey>("7d");

  useEffect(() => {
    if (isLoading) return;
    if (!user || !isAdmin) {
      router.push("/");
      return;
    }
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLoading, isAdmin]);

  async function loadLogs() {
    setIsFetching(true);
    try {
      const q = query(
        collection(db, "whatsappClickLogs"),
        orderBy("clickedAt", "desc"),
        limit(500)
      );
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as ClickLog[];
      setLogs(items);
    } catch (err) {
      console.error("Failed to load click logs:", err);
      toast.error("Failed to load click logs");
    } finally {
      setIsFetching(false);
    }
  }

  const now = Date.now();
  const cutoff = useMemo(() => {
    if (range === "7d") return now - 7 * 86400000;
    if (range === "30d") return now - 30 * 86400000;
    return 0;
  }, [range, now]);

  const filtered = useMemo(
    () => logs.filter((l) => l.clickedAt >= cutoff),
    [logs, cutoff]
  );

  const stats = useMemo(() => {
    const total = filtered.length;
    const uniqueVisitors = new Set(filtered.map((l) => l.visitorId)).size;
    const products = filtered.filter((l) => l.kind === "product").length;
    const services = filtered.filter((l) => l.kind === "service").length;

    // Top listings by clicks (in current range)
    const byListing = new Map<string, { listing: ClickLog; count: number }>();
    for (const log of filtered) {
      const key = `${log.kind}:${log.listingId}`;
      const existing = byListing.get(key);
      if (existing) {
        existing.count++;
      } else {
        byListing.set(key, { listing: log, count: 1 });
      }
    }
    const topListings = Array.from(byListing.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    // Top owners
    const byOwner = new Map<string, number>();
    for (const log of filtered) {
      if (!log.ownerId) continue;
      byOwner.set(log.ownerId, (byOwner.get(log.ownerId) || 0) + 1);
    }
    const topOwners = Array.from(byOwner.entries())
      .map(([ownerId, count]) => ({ ownerId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Earliest log (to show "since" label)
    const earliest = logs.length > 0
      ? logs[logs.length - 1].clickedAt
      : null;

    return {
      total,
      uniqueVisitors,
      products,
      services,
      topListings,
      topOwners,
      earliest,
    };
  }, [filtered, logs]);

  if (isLoading || isFetching) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <div className="text-center">
          <RefreshCw size={24} className="animate-spin text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Loading stats...</p>
        </div>
      </main>
    );
  }

  const recentClicks = filtered.slice(0, 20);

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6 pb-20">
      <div className="mx-auto w-full max-w-6xl px-4">
        <button
          onClick={() => router.back()}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-primary)]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        {/* Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <MessageCircle size={28} />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-extrabold sm:text-2xl">
                WhatsApp Click Analytics
              </h1>
              <p className="mt-1 max-w-lg text-sm text-white/90">
                Every WhatsApp tap across products and services. See what is
                converting and which listings students are most interested in.
              </p>
            </div>
            <button
              onClick={loadLogs}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm hover:bg-white/30 self-start"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {/* Range filter */}
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(["7d", "30d", "all"] as RangeKey[]).map((k) => (
            <button
              key={k}
              onClick={() => setRange(k)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                range === k
                  ? "bg-[var(--nexora-primary)] text-white shadow-md"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {k === "7d" ? "Last 7 days" : k === "30d" ? "Last 30 days" : "All logged"}
            </button>
          ))}
        </div>

        {/* Stat cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            icon={<MessageCircle size={18} />}
            label="Total clicks"
            value={stats.total}
            color="text-emerald-600"
            bg="bg-emerald-50"
          />
          <StatCard
            icon={<Users size={18} />}
            label="Unique visitors"
            value={stats.uniqueVisitors}
            color="text-blue-600"
            bg="bg-blue-50"
          />
          <StatCard
            icon={<ShoppingBag size={18} />}
            label="Product clicks"
            value={stats.products}
            color="text-orange-600"
            bg="bg-orange-50"
          />
          <StatCard
            icon={<Wrench size={18} />}
            label="Service clicks"
            value={stats.services}
            color="text-purple-600"
            bg="bg-purple-50"
          />
        </div>

        {/* Recording note */}
        {stats.earliest && (
          <p className="mt-3 text-[11px] text-gray-500 text-center">
            Tracking since{" "}
            {new Date(stats.earliest).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
            . Older clicks on the old counter field are not in this log.
          </p>
        )}

        {logs.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-gray-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <MessageCircle size={28} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">
              No clicks yet
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Clicks on WhatsApp buttons across listings will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Top listings */}
            <section className="mt-8">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-600" />
                <h2 className="text-base font-bold text-[var(--nexora-navy)]">
                  Top listings ({range === "7d" ? "7 days" : range === "30d" ? "30 days" : "all logged"})
                </h2>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
                {stats.topListings.length === 0 ? (
                  <p className="p-6 text-center text-sm text-gray-500">
                    No clicks in this range.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {stats.topListings.map((row, i) => {
                      const listing = row.listing;
                      const Icon =
                        listing.kind === "product" ? ShoppingBag : Wrench;
                      const detailHref =
                        listing.kind === "product"
                          ? `/marketplace/${listing.listingId}`
                          : `/services/${listing.listingId}`;
                      return (
                        <div
                          key={`${listing.kind}:${listing.listingId}`}
                          className="flex items-center gap-3 p-3 hover:bg-gray-50/60"
                        >
                          <span className="w-6 shrink-0 text-center text-xs font-bold text-gray-400">
                            #{i + 1}
                          </span>
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              listing.kind === "product"
                                ? "bg-orange-100 text-orange-600"
                                : "bg-purple-100 text-purple-600"
                            }`}
                          >
                            <Icon size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-gray-900">
                              {listing.listingTitle}
                            </p>
                            <p className="truncate text-[11px] text-gray-500">
                              {listing.kind} · {listing.listingCategory || "—"}
                              {listing.ownerName ? ` · ${listing.ownerName}` : ""}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-base font-extrabold text-emerald-600">
                              {row.count}
                            </p>
                            <p className="text-[10px] text-gray-400">clicks</p>
                          </div>
                          <a
                            href={detailHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            aria-label="Open listing"
                          >
                            <ExternalLink size={14} />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Recent clicks */}
            <section className="mt-8">
              <div className="mb-3 flex items-center gap-2">
                <Clock size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-[var(--nexora-navy)]">
                  Recent clicks (last 20)
                </h2>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
                <div className="divide-y divide-gray-100">
                  {recentClicks.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center gap-3 p-3 hover:bg-gray-50/60"
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          log.kind === "product"
                            ? "bg-orange-100 text-orange-600"
                            : "bg-purple-100 text-purple-600"
                        }`}
                      >
                        {log.kind === "product" ? (
                          <ShoppingBag size={14} />
                        ) : (
                          <Wrench size={14} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-gray-900">
                          {log.listingTitle}
                        </p>
                        <p className="truncate text-[11px] text-gray-500">
                          {log.userId ? `User · ${log.userId.slice(0, 8)}…` : `Visitor · ${log.visitorId.slice(0, 12)}`}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-gray-400">
                        {timeAgo(log.clickedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div
        className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-xl ${bg} ${color}`}
      >
        {icon}
      </div>
      <p className="text-2xl font-extrabold text-[var(--nexora-navy)]">
        {value.toLocaleString()}
      </p>
      <p className="text-[11px] font-medium text-gray-500 mt-0.5">{label}</p>
    </div>
  );
}