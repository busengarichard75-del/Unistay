// src/lib/ga4Client.ts
import "server-only";

import { BetaAnalyticsDataClient } from "@google-analytics/data";

let cached: BetaAnalyticsDataClient | null = null;

/**
 * Lazily initializes the GA4 Data API client.
 * Reuses the same service account as Firebase Admin (FIREBASE_CLIENT_EMAIL
 * + FIREBASE_PRIVATE_KEY). That service account must be added as a Viewer
 * on the GA4 property (Property Access Management).
 */
export function getGA4Client(): BetaAnalyticsDataClient {
  if (cached) return cached;

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (!clientEmail || !privateKey || !projectId) {
    throw new Error(
      "Firebase Admin credentials missing — cannot initialize GA4 client."
    );
  }

  cached = new BetaAnalyticsDataClient({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
    projectId,
  });

  return cached;
}

export const GA4_PROPERTY_ID =
  process.env.GA4_PROPERTY_ID || "559441315";