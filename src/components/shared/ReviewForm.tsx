// src/components/shared/ReviewForm.tsx
"use client";

import { useEffect, useState } from "react";
import { X, MessageSquare, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StarRating } from "./StarRating";
import { Review, ReviewTargetType } from "@/types/review";
import { createReview, updateReview } from "@/services/reviewService";
import { useAuth } from "@/lib/AuthContext";

interface ReviewFormProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: ReviewTargetType;
  targetId: string;
  targetOwnerId: string;
  existing?: Review | null;
  onSuccess: () => void;
}

export function ReviewForm({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetOwnerId,
  existing,
  onSuccess,
}: ReviewFormProps) {
  const { user } = useAuth();
  const [rating, setRating] = useState<number>(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRating(existing?.rating || 0);
      setComment(existing?.comment || "");
    }
  }, [isOpen, existing]);

  if (!isOpen || !user) return null;

  const isEditing = !!existing;
  const canSubmit = rating >= 1 && !isSubmitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !canSubmit) return;

    setIsSubmitting(true);
    try {
      if (isEditing) {
        await updateReview(
          user.uid,
          targetType,
          targetId,
          rating as 1 | 2 | 3 | 4 | 5,
          comment
        );
        toast.success("Review updated!");
      } else {
        await createReview({
          targetType,
          targetId,
          targetOwnerId,
          userId: user.uid,
          userName: user.fullName || user.email?.split("@")[0] || "User",
          rating: rating as 1 | 2 | 3 | 4 | 5,
          comment: comment.trim() || undefined,
        });
        toast.success("Thanks for your review!");
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error("Review submit error:", err);
      toast.error(err?.message || "Failed to save review. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm px-3 py-3 sm:items-center sm:px-4"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <MessageSquare size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                {isEditing ? "Edit your review" : "Write a review"}
              </h3>
              <p className="text-xs text-gray-500">
                Share your experience with other students
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Stars */}
          <div className="text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Your rating
            </p>
            <div className="flex justify-center">
              <StarRating value={rating} onChange={setRating} size="lg" />
            </div>
            {rating > 0 && (
              <p className="mt-2 text-xs font-medium text-gray-500">
                {rating === 1 && "Poor 😞"}
                {rating === 2 && "Fair 😐"}
                {rating === 3 && "Good 🙂"}
                {rating === 4 && "Very good 😊"}
                {rating === 5 && "Excellent! 🤩"}
              </p>
            )}
          </div>

          {/* Comment */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">
              Comment <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell others what you liked or what could be better…"
              rows={4}
              disabled={isSubmitting}
              maxLength={1000}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-[var(--nexora-primary)] focus:ring-2 focus:ring-[var(--nexora-primary)]/15 disabled:bg-gray-50"
            />
            <p className="mt-1 text-right text-[10px] text-gray-400">
              {comment.length}/1000
            </p>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex-1 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 py-3 text-sm font-bold text-white shadow-md transition-all hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  Saving…
                </span>
              ) : isEditing ? (
                "Save changes"
              ) : (
                "Post review"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}