// src/components/admin/tabs/AnalyticsTab.tsx
"use client";

import {
  Eye,
  Users,
  UserPlus,
  Clock,
  TrendingUp,
  TrendingDown,
  Smartphone,
  Tablet,
  Monitor,
  CalendarDays,
  AlertCircle,
  RefreshCw,
  Radio,
} from "lucide-react";
import type {
  GA4StatsResult,
  RealtimeData,
} from "@/services/ga4AnalyticsService";

interface AnalyticsTabProps {
  analytics: GA4StatsResult | null;
  isFetchingAnalytics: boolean;
  analyticsRange: "24h" | "7d" | "30d" | "all";
  onAnalyticsRangeChange: (r: "24h" | "7d" | "30d" | "all") => void;
  onRefresh?: () => void;
  realtime?: RealtimeData | null;
  isFetchingRealtime?: boolean;
  onRefreshRealtime?: () => void;
}

const RANGE_LABELS: Record<"24h" | "7d" | "30d" | "all", string> = {
  "24h": "Last 2 days",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  all: "Last 12 months",
};

function fmtDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

function fmtPct(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`;
}

function pctChange(current: number, previous: number): {
  delta: number;
  direction: "up" | "down" | "flat";
} {
  if (previous === 0 && current === 0) return { delta: 0, direction: "flat" };
  if (previous === 0) return { delta: 100, direction: "up" };
  const delta = ((current - previous) / previous) * 100;
  if (Math.abs(delta) < 1) return { delta: 0, direction: "flat" };
  return { delta, direction: delta > 0 ? "up" : "down" };
}

function DeltaBadge({
  current,
  previous,
}: {
  current: number;
  previous: number | null | undefined;
}) {
  if (previous === null || previous === undefined) return null;
  const { delta, direction } = pctChange(current, previous);
  if (direction === "flat") {
    return (
      <span className="text-[10px] font-semibold text-gray-500">
        ≈ no change
      </span>
    );
  }
  const Icon = direction === "up" ? TrendingUp : TrendingDown;
  const color = direction === "up" ? "text-emerald-400" : "text-red-400";
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${color}`}>
      <Icon size={11} />
      {delta > 0 ? "+" : ""}
      {delta.toFixed(0)}% vs previous
    </span>
  );
}

function BigCard({
  label,
  value,
  helper,
  Icon,
  color,
  delta,
}: {
  label: string;
  value: string;
  helper?: string;
  Icon: any;
  color: string;
  delta?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
        <Icon size={14} className={color} />
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      {helper && <p className="text-[11px] text-gray-500 mt-0.5">{helper}</p>}
      {delta && <div className="mt-1.5">{delta}</div>}
    </div>
  );
}

function LiveSection({
  realtime,
  isFetchingRealtime,
  onRefreshRealtime,
}: {
  realtime: RealtimeData | null;
  isFetchingRealtime: boolean;
  onRefreshRealtime?: () => void;
}) {
  const active = realtime?.activeUsers ?? 0;
  const isActive = active > 0;

  return (
    <div
      className={`rounded-xl border p-5 transition-colors ${
        isActive
          ? "border-emerald-700 bg-emerald-950/30"
          : "border-gray-800 bg-gray-900/50"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {isActive && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                isActive ? "bg-emerald-500" : "bg-gray-500"
              }`}
            />
          </span>
          <h3 className="text-sm font-bold text-white">Live right now</h3>
          <span className="text-[10px] text-gray-500">Last 30 min · updates every 60s</span>
        </div>
        {onRefreshRealtime && (
          <button
            onClick={onRefreshRealtime}
            disabled={isFetchingRealtime}
            className="rounded-lg bg-gray-800 p-1.5 text-gray-400 hover:bg-gray-700 hover:text-white disabled:opacity-50"
            title="Refresh live data"
          >
            <RefreshCw size={12} className={isFetchingRealtime ? "animate-spin" : ""} />
          </button>
        )}
      </div>

      {isFetchingRealtime && !realtime ? (
        <div className="animate-pulse h-20 bg-gray-900/50 rounded-lg" />
      ) : (
        <>
          {/* Big number: active users */}
          <div className="flex items-center gap-3 mb-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${
                isActive
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "bg-gray-800 text-gray-500"
              }`}
            >
              <Radio size={26} className={isActive ? "animate-pulse" : ""} />
            </div>
            <div className="min-w-0">
              <p
                className={`text-4xl font-extrabold ${
                  isActive ? "text-emerald-400" : "text-gray-400"
                }`}
              >
                {active}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {active === 0
                  ? "Nobody on the site right now"
                  : active === 1
                  ? "1 person on the site right now"
                  : `${active} people on the site right now`}
              </p>
            </div>
          </div>

          {/* Pages + events grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Which pages right now */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">
                Viewing these pages
              </p>
              {(!realtime?.topPagesNow || realtime.topPagesNow.length === 0) ? (
                <p className="text-xs text-gray-600">No active pages.</p>
              ) : (
                realtime.topPagesNow.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-1 text-xs"
                  >
                    <span className="text-gray-300 font-mono truncate">
                      {p.path}
                    </span>
                    <span className="text-emerald-400 font-semibold ml-2 shrink-0">
                      {p.users}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Events happening right now */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">
                Actions in last 30 min
              </p>
              {(!realtime?.eventsNow ||
                realtime.eventsNow.every((e) => e.count === 0)) ? (
                <p className="text-xs text-gray-600">No recent actions.</p>
              ) : (
                realtime.eventsNow
                  .filter((e) => e.count > 0)
                  .map((e) => (
                    <div
                      key={e.name}
                      className="flex items-center justify-between py-1 text-xs"
                    >
                      <span className="text-gray-300 truncate">{e.label}</span>
                      <span className="text-blue-400 font-semibold ml-2 shrink-0">
                        {e.count}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AnalyticsTab({
  analytics,
  isFetchingAnalytics,
  analyticsRange,
  onAnalyticsRangeChange,
  onRefresh,
  realtime,
  isFetchingRealtime = false,
  onRefreshRealtime,
}: AnalyticsTabProps) {
  return (
    <div className="space-y-6">
      {/* Header + range selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Website Growth</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Live data from Google Analytics · {RANGE_LABELS[analyticsRange]}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isFetchingAnalytics}
              className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-700 disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={`inline mr-1 ${isFetchingAnalytics ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          )}
          <div className="flex gap-1.5">
            {(["24h", "7d", "30d", "all"] as const).map((r) => (
              <button
                key={r}
                onClick={() => onAnalyticsRangeChange(r)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  analyticsRange === r
                    ? "bg-blue-600 text-white"
                    : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                }`}
              >
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════
          LIVE SECTION — always shown, above historical data
         ═══════════════════════════════════════════════════ */}
      <LiveSection
        realtime={realtime ?? null}
        isFetchingRealtime={isFetchingRealtime}
        onRefreshRealtime={onRefreshRealtime}
      />

      {/* Historical data — loading state */}
      {isFetchingAnalytics && !analytics ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse h-28 bg-gray-900/50 rounded-xl border border-gray-800"
            />
          ))}
        </div>
      ) : !analytics || analytics.current.sessions === 0 ? (
        <div className="bg-gray-900/50 rounded-xl border border-gray-800 p-12 text-center">
          <Eye size={40} className="mx-auto text-gray-700 mb-3" />
          <p className="text-sm text-gray-400">No visits yet in this range.</p>
          <p className="text-xs text-gray-600 mt-1">
            If you just connected GA4, give it a few minutes to start reporting.
          </p>
        </div>
      ) : (
        <>
          {/* ═══ SECTION 1 — THE BIG PICTURE ═══ */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
              The big picture
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <BigCard
                label="Total people"
                value={analytics.current.totalUsers.toLocaleString()}
                helper={`${analytics.current.newUsers.toLocaleString()} first-time visitors`}
                Icon={Users}
                color="text-blue-400"
                delta={
                  <DeltaBadge
                    current={analytics.current.totalUsers}
                    previous={analytics.previous?.totalUsers}
                  />
                }
              />
              <BigCard
                label="New visitors"
                value={analytics.current.newUsers.toLocaleString()}
                helper={
                  analytics.current.totalUsers > 0
                    ? `${((analytics.current.newUsers / analytics.current.totalUsers) * 100).toFixed(0)}% of everyone`
                    : "—"
                }
                Icon={UserPlus}
                color="text-emerald-400"
                delta={
                  <DeltaBadge
                    current={analytics.current.newUsers}
                    previous={analytics.previous?.newUsers}
                  />
                }
              />
              <BigCard
                label="Total visits"
                value={analytics.current.sessions.toLocaleString()}
                helper={`${analytics.current.pageViews.toLocaleString()} pages viewed`}
                Icon={Eye}
                color="text-purple-400"
                delta={
                  <DeltaBadge
                    current={analytics.current.sessions}
                    previous={analytics.previous?.sessions}
                  />
                }
              />
              <BigCard
                label="Avg time on site"
                value={fmtDuration(analytics.current.avgSessionDuration)}
                helper={`${fmtPct(analytics.current.engagementRate * 100)} engaged`}
                Icon={Clock}
                color="text-amber-400"
                delta={
                  <DeltaBadge
                    current={analytics.current.avgSessionDuration}
                    previous={analytics.previous?.avgSessionDuration}
                  />
                }
              />
            </div>
          </div>

          {/* ═══ SECTION 2 — WHERE PEOPLE COME FROM ═══ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-5">
              <h3 className="text-sm font-semibold text-white mb-1">
                Where people come from
              </h3>
              <p className="text-[11px] text-gray-500 mb-4">
                Traffic channels for this period
              </p>
              {analytics.bySource.length === 0 ? (
                <p className="text-xs text-gray-600">No traffic source data.</p>
              ) : (
                analytics.bySource.map((s, i) => (
                  <div key={i} className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-300 truncate">
                        {s.label}
                      </span>
                      <span className="text-xs text-gray-400 shrink-0 ml-2">
                        {s.sessions.toLocaleString()} ({s.percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
                        style={{ width: `${s.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-5">
              <h3 className="text-sm font-semibold text-white mb-1">
                What device people use
              </h3>
              <p className="text-[11px] text-gray-500 mb-4">
                Tells you whether to prioritize mobile or desktop
              </p>
              {analytics.byDevice.length === 0 ? (
                <p className="text-xs text-gray-600">No device data.</p>
              ) : (
                analytics.byDevice.map((d) => {
                  const Icon =
                    d.device === "mobile"
                      ? Smartphone
                      : d.device === "tablet"
                      ? Tablet
                      : Monitor;
                  return (
                    <div key={d.device} className="mb-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-gray-300 flex items-center gap-1.5 capitalize">
                          <Icon size={12} /> {d.device}
                        </span>
                        <span className="text-xs text-gray-400">
                          {d.sessions.toLocaleString()} ({d.percentage.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            d.device === "mobile"
                              ? "bg-purple-500"
                              : d.device === "tablet"
                              ? "bg-amber-500"
                              : "bg-blue-500"
                          }`}
                          style={{ width: `${d.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ═══ SECTION 3 — WHAT PEOPLE ARE DOING ═══ */}
          <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              What people are doing
            </h3>
            <p className="text-[11px] text-gray-500 mb-4">
              Your key actions — if any is 0, mark it as a key event in GA4
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
              {analytics.events.map((e) => (
                <div
                  key={e.name}
                  className="rounded-lg border border-gray-800 bg-gray-900/40 p-3"
                >
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 truncate">
                    {e.label}
                  </p>
                  <p className="text-xl font-bold text-white mt-1">
                    {e.count.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* ═══ SECTION 4 — DAILY GROWTH ═══ */}
          <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Daily growth
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Users and visits per day
                </p>
              </div>
              <CalendarDays size={16} className="text-gray-600" />
            </div>
            {analytics.byDay.length === 0 ? (
              <p className="text-xs text-gray-600">No daily data yet.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto -mx-2">
                {analytics.byDay.slice().reverse().map((d) => {
                  const maxUsers = Math.max(
                    ...analytics.byDay.map((x) => x.users),
                    1
                  );
                  const pct = (d.users / maxUsers) * 100;
                  return (
                    <div
                      key={d.date}
                      className="flex items-center gap-3 px-2 py-1.5 hover:bg-gray-800/40 rounded"
                    >
                      <span className="text-[11px] text-gray-500 font-mono w-20 shrink-0">
                        {d.date}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-gray-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-gray-300 font-semibold w-16 text-right shrink-0">
                        {d.users.toLocaleString()} users
                      </span>
                      <span className="text-[10px] text-gray-500 w-16 text-right shrink-0">
                        {d.sessions.toLocaleString()} visits
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ═══ SECTION 5 — TOP PAGES ═══ */}
          <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Most popular pages
            </h3>
            <p className="text-[11px] text-gray-500 mb-4">
              What people spend time on
            </p>
            {analytics.topPages.length === 0 ? (
              <p className="text-xs text-gray-600">No page data yet.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.topPages.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-1.5 border-b border-gray-800/50 last:border-0"
                  >
                    <span className="text-xs text-gray-300 font-mono truncate flex-1 min-w-0">
                      {p.path}
                    </span>
                    <span className="text-xs text-gray-400 ml-3 shrink-0">
                      {p.views.toLocaleString()} views
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-start gap-2 rounded-lg border border-blue-900/50 bg-blue-950/20 p-3">
            <AlertCircle size={14} className="text-blue-400 mt-0.5 shrink-0" />
            <div className="text-[11px] text-blue-200/80 leading-relaxed">
              <p>
                <strong>Data freshness:</strong> Live section updates every 60s
                (last 30 min). Historical section can be up to{" "}
                <strong>24–48 hours behind</strong>. Open{" "}
                <a
                  href="https://analytics.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold"
                >
                  GA4 dashboard
                </a>{" "}
                for full realtime reports.
              </p>
              <p className="mt-1">
                <strong>Growth tip:</strong> If any of your 5 actions above shows 0,
                open GA4 → Admin → Events and mark them as key events.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}