// src/services/homeDataService.server.ts
//
// Server-only data fetcher for the homepage.
// Uses firebase-admin — never the client SDK.
// Fails gracefully: any error returns empty arrays instead of throwing.
//
// Listings are shuffled on a 60-second cadence via seededShuffleById.
// Each ISR regeneration (revalidate = 60) picks a new seed, so different
// listings rotate to the front over time — giving every listing a chance.

import { db } from "@/lib/firebase-admin";
import { seededShuffleById } from "@/lib/seededShuffle";
import type { Property } from "@/types/property";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";
import type { LibraryEntryPublic } from "@/types/library";
import type { Article } from "@/types/article";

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

    // ⭐ Minute-based seed: new shuffle every 60 seconds
    const minuteSeed = Math.floor(Date.now() / 60000);

    const properties = seededShuffleById(
      sortByCreatedDesc(
        filterHidden(
          propSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Property))
        ).filter((p) => p.isActive !== false)
      ),
      `home-props-${minuteSeed}`
    );

    const services = seededShuffleById(
      sortByCreatedDesc(
        filterHidden(
          svcSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Service))
        )
      ),
      `home-services-${minuteSeed}`
    );

    const products = seededShuffleById(
      sortByCreatedDesc(
        filterHidden(
          prodSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Product))
        )
      ),
      `home-products-${minuteSeed}`
    );

    const libraryEntries = seededShuffleById(
      sortByCreatedDesc(
        filterHidden(
          libSnap.docs.map((d) => ({ id: d.id, ...d.data() } as LibraryEntryPublic))
        )
      ),
      `home-library-${minuteSeed}`
    );

    // Articles stay newest-first — editorial, no shuffle
    const articles = sortByCreatedDesc(
      artSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Article))
    );

    return { properties, services, products, libraryEntries, articles };
  } catch (error) {
    console.error("[homeDataService.server] Prefetch failed:", error);
    return EMPTY;
  }
}