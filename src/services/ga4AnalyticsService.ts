// src/services/ga4AnalyticsService.ts
import "server-only";

import { getGA4Client, GA4_PROPERTY_ID } from "@/lib/ga4Client";

export type AnalyticsRange = "24h" | "7d" | "30d" | "all";

export interface PeriodStats {
  totalUsers: number;
  newUsers: number;
  sessions: number;
  engagedSessions: number;
  engagementRate: number;
  avgSessionDuration: number;
  pageViews: number;
  bounceRate: number;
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
  date: string;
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

// ─── Realtime types ─────────────────────────────────────────
export interface RealtimePageRow {
  path: string;
  users: number;
}

export interface RealtimeDeviceRow {
  device: "mobile" | "tablet" | "desktop";
  users: number;
}

export interface RealtimeEventRow {
  name: string;
  label: string;
  count: number;
}

export interface RealtimeData {
  activeUsers: number;
  topPagesNow: RealtimePageRow[];
  byDeviceNow: RealtimeDeviceRow[];
  eventsNow: RealtimeEventRow[];
  generatedAt: number;
}

// ─── In-memory cache ────────────────────────────────────────
const statsCache = new Map<string, { data: GA4StatsResult; expiresAt: number }>();
const STATS_CACHE_TTL_MS = 5 * 60 * 1000;

function cacheGet(key: string): GA4StatsResult | null {
  const entry = statsCache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.data;
  return null;
}

function cacheSet(key: string, data: GA4StatsResult) {
  statsCache.set(key, { data, expiresAt: Date.now() + STATS_CACHE_TTL_MS });
}

// Realtime cache — much shorter TTL (30s)
let realtimeCache: { data: RealtimeData; expiresAt: number } | null = null;
const REALTIME_CACHE_TTL_MS = 30 * 1000;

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

// ─── Labels ─────────────────────────────────────────────────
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
  page_view: "Page views",
  session_start: "Session starts",
  first_visit: "First visits",
  user_engagement: "Engaged users",
  scroll: "Page scrolls",
};

const EVENT_ORDER = [
  "sign_up",
  "view_listing",
  "whatsapp_click",
  "booking_request",
  "library_unlock",
];

// ─── Parsers ────────────────────────────────────────────────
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
    const raw = dimStr(r, 0);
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

// ─── Main stats entry point ─────────────────────────────────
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

// ─── Realtime entry point ───────────────────────────────────
export async function getGA4Realtime(bypassCache = false): Promise<RealtimeData> {
  if (!bypassCache && realtimeCache && realtimeCache.expiresAt > Date.now()) {
    return realtimeCache.data;
  }

  const client = getGA4Client();
  const property = `properties/${GA4_PROPERTY_ID}`;

  const safe = async (body: any): Promise<any> => {
    try {
      const [resp] = await client.runRealtimeReport({ property, ...body });
      return resp;
    } catch (err) {
      console.error("[GA4 Realtime] failed:", (err as Error).message);
      return null;
    }
  };

  const [totalResp, pagesResp, devicesResp, eventsResp] = await Promise.all([
    safe({ metrics: [{ name: "activeUsers" }] }),
    safe({
      dimensions: [{ name: "unifiedPagePathScreen" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 5,
    }),
    safe({
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "activeUsers" }],
    }),
    safe({
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      limit: 20,
    }),
  ]);

  const activeUsers = totalResp?.rows?.[0]?.metricValues?.[0]?.value
    ? Number(totalResp.rows[0].metricValues[0].value) || 0
    : 0;

  const topPagesNow: RealtimePageRow[] = (pagesResp?.rows || [])
    .map((r: any) => ({
      path: r.dimensionValues?.[0]?.value || "/",
      users: Number(r.metricValues?.[0]?.value) || 0,
    }))
    .filter((p: RealtimePageRow) => p.users > 0);

  const byDeviceNow: RealtimeDeviceRow[] = (devicesResp?.rows || [])
    .map((r: any) => ({
      device: (r.dimensionValues?.[0]?.value || "unknown").toLowerCase() as
        | "mobile"
        | "tablet"
        | "desktop",
      users: Number(r.metricValues?.[0]?.value) || 0,
    }))
    .sort((a: RealtimeDeviceRow, b: RealtimeDeviceRow) => b.users - a.users);

  // Filter events to just our 5 key events
  const eventMap = new Map<string, number>();
  (eventsResp?.rows || []).forEach((r: any) => {
    const name = r.dimensionValues?.[0]?.value;
    const count = Number(r.metricValues?.[0]?.value) || 0;
    if (name && count > 0) eventMap.set(name, count);
  });

  const eventsNow: RealtimeEventRow[] = EVENT_ORDER.map((name) => ({
    name,
    label: EVENT_LABELS[name] || name,
    count: eventMap.get(name) || 0,
  }));

  const data: RealtimeData = {
    activeUsers,
    topPagesNow,
    byDeviceNow,
    eventsNow,
    generatedAt: Date.now(),
  };

  realtimeCache = { data, expiresAt: Date.now() + REALTIME_CACHE_TTL_MS };
  return data;
}