// src/types/review.ts
export type ReviewTargetType = "property" | "service" | "product";

export interface Review {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  targetOwnerId: string;
  userId: string;
  userName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;
  createdAt: number;
  updatedAt: number;
  adminHidden?: boolean;
  adminHiddenReason?: string;
}

export interface ReviewInput {
  targetType: ReviewTargetType;
  targetId: string;
  targetOwnerId: string;
  userId: string;
  userName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;
}

/** Deterministic doc ID — guarantees one review per user per listing */
export function getReviewDocId(
  targetType: ReviewTargetType,
  targetId: string,
  userId: string
): string {
  return `${targetType}_${targetId}_${userId}`;
}

/** "Thandiwe M." — first name + last initial */
export function getDisplayName(fullName: string): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Anonymous";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** Rounds to 1 decimal. Returns 0 when count is 0 */
export function getAverageRating(sum: number, count: number): number {
  if (!count || count <= 0) return 0;
  return Math.round((sum / count) * 10) / 10;
}