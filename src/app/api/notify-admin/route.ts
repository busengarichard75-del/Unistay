// src/app/api/notify-admin/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getAuthAdmin, getFirestoreDb } from "@/lib/firebase-admin";

const ADMIN_EMAILS = ["busengarichard75@gmail.com"];

interface NotifyPayload {
  type: "admin_booking" | "admin_appointment" | "admin_product_tap";
  title: string;
  body: string;
  link?: string;
  metadata?: Record<string, any>;
}

export async function POST(req: NextRequest) {
  try {
    // ── Auth: caller must be signed in ──
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let callerUid: string;
    try {
      const decoded = await getAuthAdmin().verifyIdToken(token);
      callerUid = decoded.uid;
    } catch {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    // ── Body ──
    const body = (await req.json()) as Partial<NotifyPayload>;
    const type = body.type;
    const title = body.title;
    const message = body.body;

    if (
      !type ||
      !title ||
      !message ||
      !["admin_booking", "admin_appointment", "admin_product_tap"].includes(type)
    ) {
      return NextResponse.json(
        { error: "Missing or invalid fields" },
        { status: 400 }
      );
    }

    // ── Resolve admin UIDs ──
    const authAdmin = getAuthAdmin();
    const adminUids: string[] = [];
    for (const email of ADMIN_EMAILS) {
      try {
        const rec = await authAdmin.getUserByEmail(email);
        adminUids.push(rec.uid);
      } catch (err) {
        console.warn(`[notify-admin] Admin not found for ${email}`, err);
      }
    }

    if (adminUids.length === 0) {
      return NextResponse.json(
        { error: "No admin account resolved" },
        { status: 500 }
      );
    }

    // ── Create notifications ──
    const db = getFirestoreDb();
    const now = Date.now();
    const link = body.link || "/admin/activity";
    const metadata = {
      ...(body.metadata || {}),
      triggeredBy: callerUid,
    };

    await Promise.all(
      adminUids.map((uid) =>
        db.collection("notifications").add({
          userId: uid,
          type,
          title: String(title).slice(0, 100),
          body: String(message).slice(0, 500),
          read: false,
          createdAt: now,
          link,
          metadata,
        })
      )
    );

    return NextResponse.json({ ok: true, notified: adminUids.length });
  } catch (error) {
    console.error("[notify-admin] Failed:", error);
    return NextResponse.json(
      { error: "Failed to notify admin" },
      { status: 500 }
    );
  }
}