// src/services/productService.ts

import {
  collection,
  addDoc,
  getDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Product } from "@/types/product";
import { withRetry, shouldRetryRead } from "@/lib/firestoreRetry";
import { assertUnderListingLimit } from "@/lib/listingLimit";

// Lazy — do NOT call collection() at module scope. This file is
// transitively imported by client components and gets evaluated
// during SSR; module-scope Firestore access crashes the server render.
function productsRef() {
  return collection(db, "products");
}

/**
 * Create a product.
 * ⚠️ Not retried — writes must not run twice.
 * ⚠️ Enforces the owner's plan listing cap before writing.
 */
export async function addProduct(data: Omit<Product, "id">): Promise<string> {
  try {
    await assertUnderListingLimit(data.ownerId);
    const docRef = await addDoc(productsRef(), data);
    return docRef.id;
  } catch (error) {
    console.error("Failed to add product:", error);
    throw error;
  }
}

/**
 * Get a product by ID.
 * ⚡ Network-resilient: 3 attempts × 15s timeout with exponential backoff.
 */
export async function getProductById(id: string): Promise<Product | null> {
  try {
    const snap = await withRetry(
      () => getDoc(doc(db, "products", id)),
      { shouldRetry: shouldRetryRead }
    );
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Product;
  } catch (error) {
    console.error("Failed to fetch product (after retries):", error);
    return null;
  }
}

/**
 * Get all products (newest first).
 * ⚡ Network-resilient: 3 attempts × 15s timeout.
 */
export async function getAllProducts(): Promise<Product[]> {
  try {
    const q = query(productsRef(), orderBy("createdAt", "desc"));
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
  } catch (error) {
    console.error("Failed to fetch products (after retries):", error);
    return [];
  }
}

/**
 * Get products owned by a specific seller (newest first).
 * ⚡ Network-resilient: 3 attempts × 15s timeout.
 */
export async function getProductsByOwner(ownerId: string): Promise<Product[]> {
  try {
    const q = query(
      productsRef(),
      where("ownerId", "==", ownerId),
      orderBy("createdAt", "desc")
    );
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
  } catch (error) {
    console.error("Failed to fetch owner products (after retries):", error);
    return [];
  }
}

/**
 * Update a product.
 * ⚠️ Not retried — writes must not run twice.
 */
export async function updateProduct(
  id: string,
  data: Partial<Product>
): Promise<void> {
  try {
    await updateDoc(doc(db, "products", id), data);
  } catch (error) {
    console.error("Failed to update product:", error);
    throw error;
  }
}

/**
 * Delete a product.
 * ⚠️ Not retried — writes must not run twice.
 */
export async function deleteProduct(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "products", id));
  } catch (error) {
    console.error("Failed to delete product:", error);
    throw error;
  }
}

/**
 * Get products in the same category, for "related listings" sidebars.
 *
 * - Excludes a specific ID (the current listing being viewed).
 * - Skips sold items unless nothing else is available.
 * - Optional universityId — when provided, prioritizes same-university items.
 * - ⚡ Network-resilient: 3 attempts × 15s timeout.
 *
 * @param category      Category to fetch (e.g., "phones")
 * @param excludeId     The current listing's ID (won't be returned)
 * @param universityId  Optional — when set, prioritizes that campus
 * @param limit         Max items to return (default 8)
 */
export async function getProductsByCategory(
  category: string,
  excludeId: string,
  universityId?: string,
  limit = 8
): Promise<Product[]> {
  try {
    const q = query(
      productsRef(),
      where("category", "==", category),
      orderBy("createdAt", "desc")
    );
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );

    const all = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Product))
      .filter((p) => !p.adminHidden && p.id !== excludeId);

    // Prefer available items; only fall back to sold if we don't have enough
    const available = all.filter((p) => p.status === "available");
    const sold = all.filter((p) => p.status !== "available");
    let items = [...available, ...sold];

    // If we have a university, prioritize same-campus items
    if (universityId) {
      items = items.sort((a, b) => {
        const aMatch = a.universityId === universityId ? 0 : 1;
        const bMatch = b.universityId === universityId ? 0 : 1;
        return aMatch - bMatch;
      });
    }

    return items.slice(0, limit);
  } catch (error) {
    console.error("Failed to fetch products by category (after retries):", error);
    return [];
  }
}