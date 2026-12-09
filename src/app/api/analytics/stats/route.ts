// src/app/api/analytics/stats/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getAuthAdmin } from "@/lib/firebase-admin";
import {
  getGA4Stats,
  type AnalyticsRange,
} from "@/services/ga4AnalyticsService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_RANGES: AnalyticsRange[] = ["24h", "7d", "30d", "all"];
const ALLOWED_ADMINS = [
  "admin@unistay.com",
  "busengarichard75@gmail.com",
];

export async function GET(req: NextRequest) {
  // ── 1. Verify admin auth ──
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const token = authHeader.slice(7);

  try {
    const decoded = await getAuthAdmin().verifyIdToken(token);
    if (!decoded.email || !ALLOWED_ADMINS.includes(decoded.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  // ── 2. Parse range ──
  const range = (req.nextUrl.searchParams.get("range") || "7d") as AnalyticsRange;
  if (!ALLOWED_RANGES.includes(range)) {
    return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  }

  const bypassCache = req.nextUrl.searchParams.get("bypassCache") === "1";

  // ── 3. Fetch GA4 stats ──
  try {
    const stats = await getGA4Stats(range, bypassCache);
    return NextResponse.json(stats);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("[analytics/stats] GA4 fetch failed:", msg);
    return NextResponse.json(
      {
        error:
          "Could not load GA4 analytics. Confirm the service account has Viewer access to GA4 property 559441315.",
        detail: msg,
      },
      { status: 500 }
    );
  }
}