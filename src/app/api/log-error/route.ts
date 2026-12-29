// src/app/api/log-error/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getFirestoreDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

interface ErrorPayload {
  fingerprint?: string;
  message?: string;
  stack?: string | null;
  name?: string | null;
  url?: string;
  userAgent?: string;
  userId?: string | null;
  extra?: Record<string, any> | null;
}

export async function POST(req: NextRequest) {
  try {
    const adminDb = getFirestoreDb();
    const body = (await req.json()) as ErrorPayload;

    const fingerprint = body.fingerprint;
    const message = body.message;

    if (
      !fingerprint ||
      !message ||
      typeof fingerprint !== "string" ||
      typeof message !== "string"
    ) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Guard against maliciously long values
    const safeFingerprint = fingerprint.slice(0, 64);
    const safeMessage = message.slice(0, 500);
    const safeStack = body.stack ? body.stack.slice(0, 2000) : null;
    const safeUrl = (body.url || "").slice(0, 500);
    const safeUA = (body.userAgent || "").slice(0, 300);

    const ref = adminDb.collection("errorLogs").doc(safeFingerprint);
    const now = Date.now();

    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);

      if (snap.exists) {
        const data = snap.data() || {};
        const userIds: string[] = Array.isArray(data.userIds)
          ? data.userIds
          : [];
        const newUserId =
          body.userId && !userIds.includes(body.userId) ? body.userId : null;
        const updatedUserIds = newUserId
          ? [...userIds, newUserId].slice(-20)
          : userIds;

        tx.update(ref, {
          count: FieldValue.increment(1),
          lastSeen: now,
          userIds: updatedUserIds,
          message: safeMessage,
          stack: safeStack || data.stack || null,
          url: safeUrl || data.url || null,
          resolved: false,
        });
      } else {
        tx.set(ref, {
          fingerprint: safeFingerprint,
          message: safeMessage,
          stack: safeStack,
          name: body.name || null,
          url: safeUrl,
          userAgent: safeUA,
          count: 1,
          firstSeen: now,
          lastSeen: now,
          userIds: body.userId ? [body.userId] : [],
          resolved: false,
          resolvedAt: null,
          resolvedBy: null,
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[log-error] Failed:", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}