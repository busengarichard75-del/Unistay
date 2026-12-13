// src/services/homeDataService.server.ts
//
// Server-only data fetcher for the redesigned homepage.
// Uses firebase-admin (via @/lib/firebase-admin) — never the client SDK.
// Fails gracefully: any error returns empty arrays instead of throwing.
//
// Additive only — nothing imports this yet. Wire it into page.tsx
// in a later step, deploy to preview first, verify, then promote.

import { db } from "@/lib/firebase-admin";
import type { Property } from "@/types/property";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";
import type { LibraryEntryPublic } from "@/types/library";
import type { Article } from "@/types/article";

// Runtime guard — prevents accidental client-side import
if (typeof window !== "undefined") {
  throw new Error(
    "[homeDataService.server] This module must only be imported from a server component."
  );
}

export interface HomeData {
  properties: Property[];
  services: Service[];
  products: Product[];
  libraryEntries: LibraryEntryPublic[];
  articles: Article[];
}

const EMPTY: HomeData = {
  properties: [],
  services: [],
  products: [],
  libraryEntries: [],
  articles: [],
};

/**
 * Fetches everything the redesigned homepage needs, in one shot.
 * All queries use firebase-admin so they run safely during SSR/ISR.
 * Any failure returns empty arrays — never throws.
 */
export async function getHomePageData(): Promise<HomeData> {
  try {
    const [propSnap, svcSnap, prodSnap, libSnap, artSnap] = await Promise.all([
      db
        .collection("properties")
        .where("verificationStatus", "==", "approved")
        .limit(30)
        .get(),
      db
        .collection("services")
        .where("status", "==", "available")
        .limit(30)
        .get(),
      db
        .collection("products")
        .where("status", "==", "available")
        .limit(30)
        .get(),
      db
        .collection("library")
        .where("status", "==", "approved")
        .limit(30)
        .get(),
      db
        .collection("articles")
        .where("published", "==", true)
        .limit(10)
        .get(),
    ]);

    const filterHidden = <T extends { adminHidden?: boolean }>(items: T[]): T[] =>
      items.filter((i) => !i.adminHidden);

    const sortByCreatedDesc = <T extends { createdAt?: number }>(items: T[]): T[] =>
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const properties = sortByCreatedDesc(
      filterHidden(
        propSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Property))
      ).filter((p) => p.isActive !== false)
    );

    const services = sortByCreatedDesc(
      filterHidden(
        svcSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Service))
      )
    );

    const products = sortByCreatedDesc(
      filterHidden(
        prodSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Product))
      )
    );

    const libraryEntries = sortByCreatedDesc(
      filterHidden(
        libSnap.docs.map((d) => ({ id: d.id, ...d.data() } as LibraryEntryPublic))
      )
    );

    const articles = sortByCreatedDesc(
      artSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Article))
    );

    return { properties, services, products, libraryEntries, articles };
  } catch (error) {
    console.error("[homeDataService.server] Prefetch failed:", error);
    return EMPTY;
  }
}