// src/app/api/analytics/realtime/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getAuthAdmin } from "@/lib/firebase-admin";
import { getGA4Realtime } from "@/services/ga4AnalyticsService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ADMINS = [
  "admin@unistay.com",
  "busengarichard75@gmail.com",
];

export async function GET(req: NextRequest) {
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

  const bypassCache = req.nextUrl.searchParams.get("bypassCache") === "1";

  try {
    const data = await getGA4Realtime(bypassCache);
    return NextResponse.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("[analytics/realtime] failed:", msg);
    return NextResponse.json(
      { error: "Could not load realtime analytics", detail: msg },
      { status: 500 }
    );
  }
}