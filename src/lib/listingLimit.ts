// src/lib/listingLimit.ts
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getPlanLimit } from "@/lib/plans";
import { getServicePlanLimit } from "@/lib/servicePlans";

/**
 * Enforces the standard plan listing cap (Products + Properties).
 */
export async function assertUnderListingLimit(ownerId: string): Promise<void> {
  // ✅ TEMPORARY: Listings are completely free. 
  // To re-enable limits in the future, simply delete this return line.
  return;

  const userSnap = await getDoc(doc(db, "users", ownerId));
  if (!userSnap.exists()) throw new Error("Cannot verify listing limit: user profile not found.");
  
  const userData = userSnap.data();
  const limit = getPlanLimit(userData?.plan, userData?.planExpiry);

  if (limit === Infinity) return;

  // ⭐ FIXED: count products + properties (NOT services)
  const [productsSnap, propertiesSnap] = await Promise.all([
    getDocs(query(collection(db, "products"), where("ownerId", "==", ownerId))),
    getDocs(query(collection(db, "properties"), where("ownerId", "==", ownerId))),
  ]);

  const total = productsSnap.size + propertiesSnap.size;

  if (total >= limit) {
    throw new Error(
      `Listing limit reached (${total}/${limit}). You can add more products or properties by upgrading your plan.`
    );
  }
}

/**
 * Enforces Service limits based on the dedicated Service Plan.
 */
export async function assertUnderServiceLimit(ownerId: string): Promise<void> {
  // ✅ TEMPORARY: Services are completely free.
  // To re-enable limits in the future, simply delete this return line.
  return;

  const userSnap = await getDoc(doc(db, "users", ownerId));
  if (!userSnap.exists()) throw new Error("Cannot verify service limit: user profile not found.");

  const userData = userSnap.data();
  const limit = getServicePlanLimit(userData?.servicePlan, userData?.servicePlanExpiry);

  if (limit === Infinity) return;

  const servicesRef = collection(db, "services");
  const q = query(servicesRef, where("ownerId", "==", ownerId));
  const snap = await getDocs(q);

  if (snap.size >= limit) {
    throw new Error(
      `You have reached your limit of ${limit} service listing(s). To add another, please upgrade your Service Shop or delete an existing listing.`
    );
  }
}