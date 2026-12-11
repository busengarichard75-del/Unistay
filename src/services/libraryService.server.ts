import "server-only";
import { db } from "@/lib/firebase-admin";
import type { LibraryEntryPublic } from "@/types/library";

/**
 * Server-only library fetch via firebase-admin.
 * Runs during SSR / ISR — safe to import from a server component.
 *
 * Deliberately NO orderBy() — avoids needing a composite Firestore
 * index (where + orderBy). Sort is client-side; 200+ docs is trivial.
 */
export async function getApprovedLibraryEntriesServer(): Promise<
  LibraryEntryPublic[]
> {
  try {
    const snap = await db
      .collection("library")
      .where("status", "==", "approved")
      .limit(200)
      .get();

    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as LibraryEntryPublic))
      .filter((e) => !e.adminHidden)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (error) {
    console.error("[library.server] prefetch failed:", error);
    return [];
  }
}