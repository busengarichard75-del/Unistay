// src/services/reviewService.ts
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  increment,
  collection,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Review,
  ReviewInput,
  ReviewTargetType,
  getReviewDocId,
  getDisplayName,
} from "@/types/review";

function listingCollection(type: ReviewTargetType): string {
  if (type === "property") return "properties";
  if (type === "service") return "services";
  return "products";
}

/**
 * Atomically adjust the listing's aggregate rating fields.
 * Uses FieldValue.increment — safe under concurrent writes.
 */
async function adjustAggregate(
  targetType: ReviewTargetType,
  targetId: string,
  countDelta: number,
  sumDelta: number
): Promise<void> {
  await updateDoc(doc(db, listingCollection(targetType), targetId), {
    ratingCount: increment(countDelta),
    ratingSum: increment(sumDelta),
  });
}

/**
 * Create a new review + increment listing's aggregate.
 * If a review already exists for this user+listing, throws a friendly error.
 */
export async function createReview(input: ReviewInput): Promise<Review> {
  const docId = getReviewDocId(input.targetType, input.targetId, input.userId);
  const ref = doc(db, "reviews", docId);
  const now = Date.now();

  const payload: Record<string, any> = {
    targetType: input.targetType,
    targetId: input.targetId,
    targetOwnerId: input.targetOwnerId,
    userId: input.userId,
    userName: getDisplayName(input.userName),
    rating: input.rating,
    createdAt: now,
    updatedAt: now,
    adminHidden: false,
  };

  if (input.comment && input.comment.trim()) {
    payload.comment = input.comment.trim();
  }

  try {
    await setDoc(ref, payload);
  } catch (err: any) {
    if (err?.code === "permission-denied") {
      throw new Error(
        "You've already reviewed this listing. Edit or delete your existing review."
      );
    }
    throw err;
  }

  await adjustAggregate(input.targetType, input.targetId, 1, input.rating);

  return { id: docId, ...payload } as Review;
}

/**
 * Update a user's existing review. Adjusts the listing's ratingSum by the delta.
 * ratingCount stays the same.
 */
export async function updateReview(
  userId: string,
  targetType: ReviewTargetType,
  targetId: string,
  newRating: 1 | 2 | 3 | 4 | 5,
  newComment?: string
): Promise<void> {
  const docId = getReviewDocId(targetType, targetId, userId);
  const ref = doc(db, "reviews", docId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Review not found. It may have been removed.");
  }

  const data = snap.data() as Review;
  const oldRating = data.rating as number;
  const wasHidden = data.adminHidden === true;
  const delta = newRating - oldRating;

  const update: Record<string, any> = {
    rating: newRating,
    updatedAt: Date.now(),
  };

  if (newComment !== undefined) {
    if (newComment.trim()) update.comment = newComment.trim();
    else update.comment = null;
  }

  await updateDoc(ref, update);

  if (!wasHidden && delta !== 0) {
    await adjustAggregate(targetType, targetId, 0, delta);
  }
}

/**
 * Delete a user's own review. Decrements the listing's aggregate.
 */
export async function deleteReview(
  userId: string,
  targetType: ReviewTargetType,
  targetId: string
): Promise<void> {
  const docId = getReviewDocId(targetType, targetId, userId);
  const ref = doc(db, "reviews", docId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as Review;
  const wasHidden = data.adminHidden === true;

  await deleteDoc(ref);

  if (!wasHidden) {
    await adjustAggregate(targetType, targetId, -1, -data.rating);
  }
}

/**
 * Fetch visible reviews for a listing, newest first.
 * ⚠️ Requires a Firestore composite index on:
 *    targetType (ASC), targetId (ASC), adminHidden (ASC), createdAt (DESC)
 */
export async function getReviewsForTarget(
  targetType: ReviewTargetType,
  targetId: string,
  maxItems = 50
): Promise<Review[]> {
  const q = query(
    collection(db, "reviews"),
    where("targetType", "==", targetType),
    where("targetId", "==", targetId),
    where("adminHidden", "==", false),
    orderBy("createdAt", "desc"),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review));
}

/**
 * Fetch a specific user's review for a listing (if it exists and is visible).
 * Returns null if not found or if hidden from this user.
 */
export async function getUserReview(
  userId: string,
  targetType: ReviewTargetType,
  targetId: string
): Promise<Review | null> {
  const docId = getReviewDocId(targetType, targetId, userId);
  try {
    const snap = await getDoc(doc(db, "reviews", docId));
    if (!snap.exists()) return null;
    return { id: docId, ...snap.data() } as Review;
  } catch (err: any) {
    if (err?.code === "permission-denied") return null;
    throw err;
  }
}

// ─── ADMIN ACTIONS ─────────────────────────────────────────

export async function hideReview(reviewId: string, reason?: string): Promise<void> {
  const ref = doc(db, "reviews", reviewId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data() as Review;
  if (data.adminHidden) return;

  await updateDoc(ref, {
    adminHidden: true,
    adminHiddenReason: reason || "Hidden by admin",
  });

  await adjustAggregate(data.targetType, data.targetId, -1, -data.rating);
}

export async function unhideReview(reviewId: string): Promise<void> {
  const ref = doc(db, "reviews", reviewId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data() as Review;
  if (!data.adminHidden) return;

  await updateDoc(ref, {
    adminHidden: false,
    adminHiddenReason: null,
  });

  await adjustAggregate(data.targetType, data.targetId, 1, data.rating);
}

export async function deleteReviewAsAdmin(reviewId: string): Promise<void> {
  const ref = doc(db, "reviews", reviewId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data() as Review;

  await deleteDoc(ref);

  if (!data.adminHidden) {
    await adjustAggregate(data.targetType, data.targetId, -1, -data.rating);
  }
}