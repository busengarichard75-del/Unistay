// src/components/admin/tabs/ReviewsTab.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toast } from "sonner";
import {
  Star,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import {
  hideReview,
  unhideReview,
  deleteReviewAsAdmin,
} from "@/services/reviewService";
import type { Review, ReviewTargetType } from "@/types/review";

interface ReviewsTabProps {
  adminEmail: string;
}

export function ReviewsTab({ adminEmail }: ReviewsTabProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [filter, setFilter] = useState<"all" | "visible" | "hidden">("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchReviews = useCallback(async () => {
    setIsFetching(true);
    try {
      const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Review)));
    } catch (err) {
      console.error("Failed to fetch reviews:", err);
      toast.error("Failed to load reviews");
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === "visible" && r.adminHidden) return false;
      if (filter === "hidden" && !r.adminHidden) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.userName} ${r.comment || ""} ${r.targetId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, filter, search]);

  const handleHide = async (review: Review) => {
    const reason = window.prompt("Reason for hiding this review (visible to admins):");
    if (!reason) return;
    setBusyId(review.id);
    try {
      await hideReview(review.id, reason);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === review.id
            ? { ...r, adminHidden: true, adminHiddenReason: reason }
            : r
        )
      );
      toast.success("Review hidden.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to hide review");
    } finally {
      setBusyId(null);
    }
  };

  const handleUnhide = async (review: Review) => {
    setBusyId(review.id);
    try {
      await unhideReview(review.id);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === review.id
            ? { ...r, adminHidden: false, adminHiddenReason: undefined }
            : r
        )
      );
      toast.success("Review restored.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore review");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (review: Review) => {
    if (
      !window.confirm(
        `Permanently delete this review by "${review.userName}"? This cannot be undone.`
      )
    )
      return;
    setBusyId(review.id);
    try {
      await deleteReviewAsAdmin(review.id);
      setReviews((prev) => prev.filter((r) => r.id !== review.id));
      toast.success("Review deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete review");
    } finally {
      setBusyId(null);
    }
  };

  const counts = {
    total: reviews.length,
    visible: reviews.filter((r) => !r.adminHidden).length,
    hidden: reviews.filter((r) => r.adminHidden).length,
  };

  const targetTypeLabel = (t: ReviewTargetType) => {
    if (t === "property") return "Property";
    if (t === "service") return "Service";
    return "Product";
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-gray-800 bg-gray-900/40 p-4">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">
            Total Reviews
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{counts.total}</p>
        </div>
        <div className="rounded-2xl border border-emerald-800/50 bg-emerald-900/20 p-4">
          <p className="text-[10px] uppercase tracking-wider text-emerald-400">
            Visible
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{counts.visible}</p>
        </div>
        <div className="rounded-2xl border border-red-800/50 bg-red-900/20 p-4">
          <p className="text-[10px] uppercase tracking-wider text-red-400">
            Hidden
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{counts.hidden}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "visible", "hidden"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === f
                ? "bg-blue-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
            }`}
          >
            {f === "all" ? "All" : f === "visible" ? "Visible" : "Hidden"}
          </button>
        ))}
        <div className="flex-1" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by reviewer or comment..."
          className="w-64 rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none focus:border-blue-500"
        />
        <button
          onClick={fetchReviews}
          disabled={isFetching}
          className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-700 disabled:opacity-50"
        >
          <RefreshCw
            size={12}
            className={`inline mr-1 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* List */}
      <div className="rounded-2xl border border-gray-800 bg-gray-900/40 overflow-hidden">
        <div className="divide-y divide-gray-800 max-h-[700px] overflow-y-auto">
          {isFetching ? (
            <div className="p-8 text-center">
              <RefreshCw size={20} className="animate-spin inline text-gray-500" />
              <p className="mt-2 text-xs text-gray-500">Loading reviews...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center">
              <MessageSquare size={24} className="mx-auto text-gray-600 mb-2" />
              <p className="text-sm text-gray-400">
                {search || filter !== "all"
                  ? "No reviews match your filter"
                  : "No reviews yet"}
              </p>
            </div>
          ) : (
            filtered.map((review) => (
              <div
                key={review.id}
                className={`p-4 transition-colors hover:bg-gray-800/30 ${
                  review.adminHidden ? "bg-red-950/20" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {/* Header */}
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-white">
                        {review.userName}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={12}
                            className={
                              n <= review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-gray-700"
                            }
                          />
                        ))}
                      </div>
                      <span className="rounded-full bg-gray-800 px-2 py-0.5 text-[10px] text-gray-400">
                        {targetTypeLabel(review.targetType)} ·{" "}
                        {review.targetId.slice(0, 8)}
                      </span>
                      {review.adminHidden && (
                        <span className="rounded-full bg-red-900/60 px-2 py-0.5 text-[10px] font-semibold text-red-300">
                          HIDDEN
                        </span>
                      )}
                    </div>

                    {/* Comment */}
                    {review.comment ? (
                      <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
                        {review.comment}
                      </p>
                    ) : (
                      <p className="text-xs italic text-gray-600">No comment</p>
                    )}

                    {/* Meta */}
                    <p className="mt-2 text-[11px] text-gray-500">
                      {new Date(review.createdAt).toLocaleString()}
                      {review.adminHidden && review.adminHiddenReason && (
                        <> · Hidden: {review.adminHiddenReason}</>
                      )}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 gap-1.5">
                    {review.adminHidden ? (
                      <button
                        onClick={() => handleUnhide(review)}
                        disabled={busyId === review.id}
                        className="rounded-lg bg-emerald-900/40 px-2.5 py-1.5 text-[11px] text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-50"
                        title="Restore to public"
                      >
                        <Eye size={12} className="inline mr-1" /> Restore
                      </button>
                    ) : (
                      <button
                        onClick={() => handleHide(review)}
                        disabled={busyId === review.id}
                        className="rounded-lg bg-amber-900/40 px-2.5 py-1.5 text-[11px] text-amber-300 hover:bg-amber-900/60 disabled:opacity-50"
                        title="Hide from public (reversible)"
                      >
                        <EyeOff size={12} className="inline mr-1" /> Hide
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(review)}
                      disabled={busyId === review.id}
                      className="rounded-lg bg-red-900/40 px-2.5 py-1.5 text-[11px] text-red-300 hover:bg-red-900/60 disabled:opacity-50"
                      title="Delete permanently"
                    >
                      <Trash2 size={12} className="inline mr-1" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}