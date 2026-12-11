// src/services/serviceService.ts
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
import { Service } from "@/types/service";
import { withRetry, shouldRetryRead } from "@/lib/firestoreRetry";
import { assertUnderServiceLimit } from "@/lib/listingLimit"; // ⭐ FIXED import

// Lazy — do NOT call collection() at module scope. This file is
// transitively imported by client components and gets evaluated
// during SSR; module-scope Firestore access crashes the server render.
function servicesRef() {
  return collection(db, "services");
}

export async function addService(data: Omit<Service, "id">): Promise<string> {
  try {
    await assertUnderServiceLimit(data.ownerId); // ⭐ FIXED: was assertUnderListingLimit
    const docRef = await addDoc(servicesRef(), data);
    return docRef.id;
  } catch (error) {
    console.error("Failed to add service:", error);
    throw error;
  }
}

export async function getServiceById(id: string): Promise<Service | null> {
  try {
    const snap = await withRetry(
      () => getDoc(doc(db, "services", id)),
      { shouldRetry: shouldRetryRead }
    );
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Service;
  } catch (error) {
    console.error("Failed to fetch service (after retries):", error);
    return null;
  }
}

export async function getAllServices(): Promise<Service[]> {
  try {
    const q = query(servicesRef(), orderBy("createdAt", "desc"));
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Service));
  } catch (error) {
    console.error("Failed to fetch services (after retries):", error);
    return [];
  }
}

export async function getServicesByOwner(ownerId: string): Promise<Service[]> {
  try {
    const q = query(
      servicesRef(),
      where("ownerId", "==", ownerId),
      orderBy("createdAt", "desc")
    );
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Service));
  } catch (error) {
    console.error("Failed to fetch owner services (after retries):", error);
    return [];
  }
}

export async function updateService(
  id: string,
  data: Partial<Service>
): Promise<void> {
  try {
    await updateDoc(doc(db, "services", id), data);
  } catch (error) {
    console.error("Failed to update service:", error);
    throw error;
  }
}

export async function deleteService(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "services", id));
  } catch (error) {
    console.error("Failed to delete service:", error);
    throw error;
  }
}

export async function getServicesByCategory(
  category: string,
  excludeId: string,
  universityId?: string,
  limit = 8
): Promise<Service[]> {
  try {
    const q = query(
      servicesRef(),
      where("category", "==", category),
      orderBy("createdAt", "desc")
    );
    const snap = await withRetry(
      () => getDocs(q),
      { shouldRetry: shouldRetryRead }
    );

    let items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Service))
      .filter((s) => !s.adminHidden && s.id !== excludeId);

    if (universityId) {
      items = items.sort((a, b) => {
        const aMatch = a.universityId === universityId ? 0 : 1;
        const bMatch = b.universityId === universityId ? 0 : 1;
        return aMatch - bMatch;
      });
    }

    return items.slice(0, limit);
  } catch (error) {
    console.error("Failed to fetch services by category (after retries):", error);
    return [];
  }
}