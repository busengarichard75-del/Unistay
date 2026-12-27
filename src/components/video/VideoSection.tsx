// src/components/video/VideoSection.tsx
import Link from "next/link";
import {
  Video,
  Clock,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { extractYouTubeId, getVideoTypeLabel } from "@/lib/videoUtils";

interface VideoSectionProps {
  videoUrl?: string | null;
  videoId?: string | null;
  videoType?: string | null;
  videoStatus?: "pending" | "approved" | "rejected" | null;
  videoRejectReason?: string | null;
  isOwner?: boolean;
  title?: string;
}

export function VideoSection({
  videoUrl,
  videoId,
  videoType,
  videoStatus,
  videoRejectReason,
  isOwner = false,
  title,
}: VideoSectionProps) {
  const id = videoId || (videoUrl ? extractYouTubeId(videoUrl) : null);
  const isApproved = videoStatus === "approved" && !!id;

  // ─── PUBLIC VIEW: approved video ───
  if (isApproved) {
    return (
      <section className="mt-5 overflow-hidden rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50/70 via-white to-indigo-50/40 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-sm">
              <Video size={18} />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-purple-700">
                {getVideoTypeLabel(videoType)}
              </p>
              <p className="text-[11px] font-medium text-gray-500">
                Live action — see it before you go
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200">
            <CheckCircle2 size={11} /> Verified Video
          </span>
        </div>

        <VideoPlayer
          videoId={id}
          url={videoUrl}
          title={title || getVideoTypeLabel(videoType)}
        />

        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-gray-500">
          <Sparkles size={12} className="text-purple-500 shrink-0" />
          Recorded by the owner and approved by Peza ZM team.
        </p>
      </section>
    );
  }

  // ─── Not approved and not owner: hide completely ───
  if (!isOwner) return null;

  // ─── OWNER VIEW: pending review ───
  if (videoStatus === "pending" && id) {
    return (
      <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {id && (
            <div className="w-full sm:w-48 shrink-0">
              <VideoPlayer videoId={id} url={videoUrl} title={title} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <Clock size={14} /> Video Under Review
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              Your video is waiting for admin approval. It usually takes 1–2
              hours. Once approved, it will appear publicly on this listing.
            </p>
            <Link
              href="/dashboard/videos"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:underline"
            >
              Manage showcase videos <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // ─── OWNER VIEW: rejected ───
  if (videoStatus === "rejected") {
    return (
      <section className="mt-5 rounded-2xl border border-red-200 bg-red-50/70 p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {id && (
            <div className="w-full sm:w-48 shrink-0">
              <VideoPlayer videoId={id} url={videoUrl} title={title} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-bold text-red-700">
              <AlertTriangle size={14} /> Video Was Rejected
            </p>
            {videoRejectReason && (
              <p className="mt-1 rounded-lg bg-white/80 border border-red-100 px-2.5 py-1.5 text-xs text-red-700">
                Reason: {videoRejectReason}
              </p>
            )}
            <Link
              href="/dashboard/videos"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors"
            >
              Submit a new video <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // ─── OWNER VIEW: no video yet ───
  return (
    <section className="mt-5 rounded-2xl border-2 border-dashed border-gray-300 bg-white/80 p-4 sm:p-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            <Video size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-[var(--nexora-navy)]">
              No showcase video yet
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              Add a short video tour or skill demo to get 3–5× more clicks. 100% free.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/videos"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity"
        >
          Add a Video <ArrowRight size={13} />
        </Link>
      </div>
    </section>
  );
}