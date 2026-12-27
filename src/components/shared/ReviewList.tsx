// src/components/shared/ReviewList.tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { MessageSquare, Pencil, Trash2, Star, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { StarRating } from "./StarRating";
import { ReviewForm } from "./ReviewForm";
import {
  getReviewsForTarget,
  deleteReview,
} from "@/services/reviewService";
import {
  Review,
  ReviewTargetType,
  getAverageRating,
} from "@/types/review";

interface ReviewListProps {
  targetType: ReviewTargetType;
  targetId: string;
  targetOwnerId: string;
  ratingsEnabled: boolean;
  ratingCount: number;
  ratingSum: number;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function ReviewList({
  targetType,
  targetId,
  targetOwnerId,
  ratingsEnabled,
  ratingCount,
  ratingSum,
}: ReviewListProps) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await getReviewsForTarget(targetType, targetId, 50);
      setReviews(all);

      if (user) {
        const mine = all.find((r) => r.userId === user.uid) || null;
        setUserReview(mine);
      } else {
        setUserReview(null);
      }
    } catch (err) {
      console.error("Failed to load reviews:", err);
    } finally {
      setIsLoading(false);
    }
  }, [targetType, targetId, user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!ratingsEnabled) return null;

  const average = getAverageRating(ratingSum, ratingCount);
  const isOwner = user && user.uid === targetOwnerId;
  const canWriteReview = !!user && !isOwner && !userReview;

  async function handleDelete() {
    if (!user || !userReview) return;
    if (!window.confirm("Delete your review? This can't be undone.")) return;

    setIsDeleting(true);
    try {
      await deleteReview(user.uid, targetType, targetId);
      toast.success("Review deleted.");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete review.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    // ⭐ Section background = light grey canvas
    <section className="mt-4 rounded-2xl border border-gray-200 bg-slate-50 p-6 shadow-sm">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <Star size={18} className="text-amber-500 fill-amber-500" />
          <h2 className="text-base font-bold text-[var(--nexora-navy)]">
            Reviews
          </h2>
          {ratingCount > 0 && (
            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-gray-600 shadow-sm">
              {ratingCount}
            </span>
          )}
        </div>

        {canWriteReview && (
          <button
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform hover:scale-105 active:scale-95"
          >
            <MessageSquare size={13} />
            Write a review
          </button>
        )}

        {user && !isOwner && userReview && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFormOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              <Pencil size={12} />
              Edit yours
            </button>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-100 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 size={12} />
              {isDeleting ? "…" : "Delete"}
            </button>
          </div>
        )}
      </div>

      {/* Summary */}
      {ratingCount > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-xl bg-white border border-amber-200 p-4 shadow-sm">
          <div className="text-center">
            <p className="text-3xl font-extrabold text-amber-600 leading-none">
              {average.toFixed(1)}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-700">
              out of 5
            </p>
          </div>
          <div className="flex-1">
            <StarRating value={average} size="md" />
            <p className="mt-1 text-xs text-gray-600">
              Based on {ratingCount} review{ratingCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      )}

      {/* Owner note */}
      {isOwner && (
        <div className="mb-4 rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-700">
          Students can leave reviews for your listing. You can&apos;t review your own listing.
        </div>
      )}

      {/* Not logged in */}
      {!user && (
        <div className="mb-4 rounded-xl bg-white border border-gray-200 p-3 text-xs text-gray-600">
          <Link
            href="/login"
            className="font-semibold text-[var(--nexora-primary)] hover:underline"
          >
            Log in
          </Link>{" "}
          to leave a review for this listing.
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse rounded-xl bg-white p-4 shadow-sm">
              <div className="mb-2 h-4 w-1/3 rounded bg-gray-200" />
              <div className="h-3 w-full rounded bg-gray-200" />
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <Star size={24} />
          </div>
          <p className="text-sm font-medium text-gray-700">No reviews yet</p>
          <p className="mt-1 text-xs text-gray-500">
            Be the first to share your experience!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => {
            const isMine = user && review.userId === user.uid;
            const initials = review.userName
              .split(" ")
              .map((p) => p[0])
              .filter(Boolean)
              .slice(0, 2)
              .join("")
              .toUpperCase();

            return (
              <div
                key={review.id}
                className={`rounded-xl border p-4 shadow-sm transition-all hover:shadow-md ${
                  isMine
                    ? "border-blue-300 bg-blue-50"
                    : "border-gray-200 bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                      isMine
                        ? "bg-gradient-to-br from-blue-500 to-indigo-600"
                        : "bg-gradient-to-br from-[var(--nexora-navy)] to-indigo-900"
                    }`}
                  >
                    {initials || <UserIcon size={14} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-gray-900">
                        {review.userName}
                      </p>
                      {isMine && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm">
                          You
                        </span>
                      )}
                      <span className="text-[11px] text-gray-400">
                        {timeAgo(review.createdAt)}
                      </span>
                    </div>
                    <div className="mt-1">
                      <StarRating value={review.rating} size="sm" />
                    </div>
                    {review.comment && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                        {review.comment}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Form modal */}
      <ReviewForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        targetType={targetType}
        targetId={targetId}
        targetOwnerId={targetOwnerId}
        existing={userReview}
        onSuccess={load}
      />
    </section>
  );
}