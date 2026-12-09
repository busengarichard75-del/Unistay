// src/services/ga4AnalyticsService.ts
import "server-only";

import { getGA4Client, GA4_PROPERTY_ID } from "@/lib/ga4Client";

export type AnalyticsRange = "24h" | "7d" | "30d" | "all";

export interface PeriodStats {
  totalUsers: number;
  newUsers: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;      // 0–1
  avgSessionDuration: number;  // seconds
  pageViews: number;
  bounceRate: number;          // 0–1
}

export interface SourceRow {
  source: string;
  label: string;
  sessions: number;
  percentage: number;
}

export interface DeviceRow {
  device: "mobile" | "tablet" | "desktop";
  sessions: number;
  percentage: number;
}

export interface DayRow {
  date: string;   // YYYY-MM-DD
  users: number;
  sessions: number;
}

export interface EventRow {
  name: string;
  label: string;
  count: number;
}

export interface PageRow {
  path: string;
  views: number;
}

export interface GA4StatsResult {
  range: AnalyticsRange;
  generatedAt: number;
  current: PeriodStats;
  previous: PeriodStats | null;
  bySource: SourceRow[];
  byDevice: DeviceRow[];
  byDay: DayRow[];
  events: EventRow[];
  topPages: PageRow[];
}

// ─── In-memory cache (5 min) ────────────────────────────────
const cache = new Map<string, { data: GA4StatsResult; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function cacheGet(key: string): GA4StatsResult | null {
  const entry = cache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.data;
  return null;
}

function cacheSet(key: string, data: GA4StatsResult) {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ─── Date ranges ────────────────────────────────────────────
function getDateRanges(range: AnalyticsRange): {
  current: { startDate: string; endDate: string };
  previous: { startDate: string; endDate: string } | null;
} {
  switch (range) {
    case "24h":
      return {
        current: { startDate: "yesterday", endDate: "today" },
        previous: { startDate: "3daysAgo", endDate: "2daysAgo" },
      };
    case "7d":
      return {
        current: { startDate: "7daysAgo", endDate: "today" },
        previous: { startDate: "14daysAgo", endDate: "8daysAgo" },
      };
    case "30d":
      return {
        current: { startDate: "30daysAgo", endDate: "today" },
        previous: { startDate: "60daysAgo", endDate: "31daysAgo" },
      };
    case "all":
      return {
        current: { startDate: "365daysAgo", endDate: "today" },
        previous: null,
      };
  }
}

// ─── Plain English labels ───────────────────────────────────
const SOURCE_LABELS: Record<string, string> = {
  "Organic Search": "Google search",
  "Paid Search": "Paid ads",
  "Organic Social": "Social media",
  "Paid Social": "Paid social ads",
  "Direct": "Direct (typed URL or bookmark)",
  "Referral": "Referred by other sites",
  "Email": "Email links",
  "Organic Video": "Video platforms",
  "Affiliates": "Affiliate links",
  "Display": "Display ads",
  "Unassigned": "Unknown source",
};

const EVENT_LABELS: Record<string, string> = {
  sign_up: "New sign-ups",
  view_listing: "Listings viewed",
  whatsapp_click: "WhatsApp contacts",
  booking_request: "Booking requests",
  library_unlock: "Materials unlocked",
};

const EVENT_ORDER = [
  "sign_up",
  "view_listing",
  "whatsapp_click",
  "booking_request",
  "library_unlock",
];

// ─── Response parsers ──────────────────────────────────────
function metricNum(row: any, index: number): number {
  const v = row?.metricValues?.[index]?.value;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function dimStr(row: any, index: number): string {
  return row?.dimensionValues?.[index]?.value || "";
}

function parseSummary(resp: any): PeriodStats {
  const row = resp?.totals?.[0] || resp?.rows?.[0];
  return {
    totalUsers: metricNum(row, 0),
    newUsers: metricNum(row, 1),
    sessions: metricNum(row, 2),
    engagedSessions: metricNum(row, 3),
    engagementRate: metricNum(row, 4),
    avgSessionDuration: metricNum(row, 5),
    pageViews: metricNum(row, 6),
    bounceRate: metricNum(row, 7),
  };
}

function parseSources(resp: any): SourceRow[] {
  const rows = resp?.rows || [];
  const total = rows.reduce((s: number, r: any) => s + metricNum(r, 0), 0);
  return rows
    .map((r: any) => {
      const raw = dimStr(r, 0) || "Unassigned";
      return {
        source: raw,
        label: SOURCE_LABELS[raw] || raw,
        sessions: metricNum(r, 0),
        percentage: total > 0 ? (metricNum(r, 0) / total) * 100 : 0,
      };
    })
    .slice(0, 8);
}

function parseDevices(resp: any): DeviceRow[] {
  const rows = resp?.rows || [];
  const total = rows.reduce((s: number, r: any) => s + metricNum(r, 0), 0);
  const order: Record<string, number> = { mobile: 0, tablet: 1, desktop: 2 };
  return rows
    .map((r: any) => {
      const device = (dimStr(r, 0) || "desktop").toLowerCase() as
        | "mobile"
        | "tablet"
        | "desktop";
      return {
        device,
        sessions: metricNum(r, 0),
        percentage: total > 0 ? (metricNum(r, 0) / total) * 100 : 0,
      };
    })
    .sort((a: DeviceRow, b: DeviceRow) => (order[a.device] ?? 9) - (order[b.device] ?? 9));
}

function parseByDay(resp: any): DayRow[] {
  return (resp?.rows || []).map((r: any) => {
    const raw = dimStr(r, 0); // "YYYYMMDD"
    const date =
      raw.length === 8
        ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
        : raw;
    return {
      date,
      users: metricNum(r, 0),
      sessions: metricNum(r, 1),
    };
  });
}

function parseEvents(resp: any): EventRow[] {
  const rows = resp?.rows || [];
  const map = new Map<string, number>();
  rows.forEach((r: any) => {
    const name = dimStr(r, 0);
    if (!name || name === "(not set)") return;
    map.set(name, metricNum(r, 0));
  });
  return EVENT_ORDER.map((name) => ({
    name,
    label: EVENT_LABELS[name] || name,
    count: map.get(name) || 0,
  }));
}

function parseTopPages(resp: any): PageRow[] {
  return (resp?.rows || [])
    .map((r: any) => ({
      path: dimStr(r, 0) || "/",
      views: metricNum(r, 0),
    }))
    .filter((p: PageRow) => p.path !== "/" || p.views > 0)
    .slice(0, 10);
}

// ─── Main entry point ──────────────────────────────────────
export async function getGA4Stats(
  range: AnalyticsRange,
  bypassCache = false
): Promise<GA4StatsResult> {
  const cacheKey = `ga4:${range}`;
  if (!bypassCache) {
    const hit = cacheGet(cacheKey);
    if (hit) return hit;
  }

  const client = getGA4Client();
  const property = `properties/${GA4_PROPERTY_ID}`;
  const { current, previous } = getDateRanges(range);

  const safe = async (body: any): Promise<any> => {
    try {
      const [resp] = await client.runReport({ property, ...body });
      return resp;
    } catch (err) {
      console.error("[GA4] Report failed:", (err as Error).message);
      return null;
    }
  };

  const summaryMetrics = [
    { name: "totalUsers" },
    { name: "newUsers" },
    { name: "sessions" },
    { name: "engagedSessions" },
    { name: "engagementRate" },
    { name: "averageSessionDuration" },
    { name: "screenPageViews" },
    { name: "bounceRate" },
  ];

  const [curSummary, prevSummary, sourcesResp, devicesResp, dayResp, eventsResp, pagesResp] =
    await Promise.all([
      safe({ dateRanges: [current], metrics: summaryMetrics }),
      previous
        ? safe({ dateRanges: [previous], metrics: summaryMetrics })
        : Promise.resolve(null),
      safe({
        dateRanges: [current],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 10,
      }),
      safe({
        dateRanges: [current],
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "sessions" }],
      }),
      safe({
        dateRanges: [current],
        dimensions: [{ name: "date" }],
        metrics: [{ name: "totalUsers" }, { name: "sessions" }],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
      safe({
        dateRanges: [current],
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: {
          filter: {
            fieldName: "eventName",
            inListFilter: {
              values: [
                "sign_up",
                "view_listing",
                "whatsapp_click",
                "booking_request",
                "library_unlock",
              ],
            },
          },
        },
      }),
      safe({
        dateRanges: [current],
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      }),
    ]);

  const result: GA4StatsResult = {
    range,
    generatedAt: Date.now(),
    current: curSummary ? parseSummary(curSummary) : emptyStats(),
    previous: prevSummary ? parseSummary(prevSummary) : null,
    bySource: sourcesResp ? parseSources(sourcesResp) : [],
    byDevice: devicesResp ? parseDevices(devicesResp) : [],
    byDay: dayResp ? parseByDay(dayResp) : [],
    events: eventsResp ? parseEvents(eventsResp) : [],
    topPages: pagesResp ? parseTopPages(pagesResp) : [],
  };

  cacheSet(cacheKey, result);
  return result;
}

function emptyStats(): PeriodStats {
  return {
    totalUsers: 0,
    newUsers: 0,
    sessions: 0,
    engagedSessions: 0,
    engagementRate: 0,
    avgSessionDuration: 0,
    pageViews: 0,
    bounceRate: 0,
  };
}