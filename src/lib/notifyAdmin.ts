// src/lib/notifyAdmin.ts
import { auth } from "@/lib/firebase";

export type AdminNotifyType =
  | "admin_booking"
  | "admin_appointment"
  | "admin_product_tap";

export interface AdminNotifyInput {
  type: AdminNotifyType;
  title: string;
  body: string;
  link?: string;
  metadata?: Record<string, any>;
}

/**
 * Fire-and-forget admin notification.
 * Never throws — booking/appointment/tap flows should not fail if this fails.
 */
export async function notifyAdmin(input: AdminNotifyInput): Promise<void> {
  try {
    const user = auth.currentUser;
    if (!user) return; // not signed in → skip
    const token = await user.getIdToken();
    if (!token) return;

    await fetch("/api/notify-admin", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
  } catch (err) {
    console.warn("[notifyAdmin] failed (non-fatal):", err);
  }
}