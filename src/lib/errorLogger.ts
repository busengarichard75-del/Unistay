// src/lib/errorLogger.ts
"use client";

import { auth } from "@/lib/firebase";

const DEDUP_KEY = "pezazm_error_dedup";
const DEDUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

function getFingerprint(message: string, stack?: string, url?: string): string {
  const base = [
    (message || "").slice(0, 120),
    url ? url.split("?")[0].slice(-100) : "",
    stack ? (stack.split("\n")[1] || "").trim().slice(0, 100) : "",
  ].join("|");

  let h = 0;
  for (let i = 0; i < base.length; i++) {
    h = ((h << 5) - h + base.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

function shouldSend(fingerprint: string): boolean {
  try {
    const raw = localStorage.getItem(DEDUP_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const now = Date.now();

    for (const k of Object.keys(map)) {
      if (now - map[k] > DEDUP_WINDOW_MS) delete map[k];
    }
    if (map[fingerprint] && now - map[fingerprint] < DEDUP_WINDOW_MS) {
      return false;
    }
    map[fingerprint] = now;
    localStorage.setItem(DEDUP_KEY, JSON.stringify(map));
    return true;
  } catch {
    return true;
  }
}

export interface ClientErrorPayload {
  message: string;
  stack?: string;
  name?: string;
  url?: string;
  userAgent?: string;
  extra?: Record<string, any>;
}

export async function logClientError(input: ClientErrorPayload): Promise<void> {
  try {
    const url =
      input.url ||
      (typeof window !== "undefined" ? window.location.href : "");

    const fingerprint = getFingerprint(input.message, input.stack, url);
    if (!shouldSend(fingerprint)) return;

    let userId: string | null = null;
    try {
      userId = auth.currentUser?.uid || null;
    } catch {
      // silent
    }

    await fetch("/api/log-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fingerprint,
        message: input.message?.slice(0, 500) || "Unknown error",
        stack: input.stack?.slice(0, 2000) || null,
        name: input.name || null,
        url: url.slice(0, 500),
        userAgent: (
          input.userAgent ||
          (typeof navigator !== "undefined" ? navigator.userAgent : "")
        ).slice(0, 300),
        userId,
        extra: input.extra || null,
      }),
    });
  } catch {
    // Never throws — logging must be invisible to the user
  }
}