// src/components/video/VideoPlayer.tsx
"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import {
  extractYouTubeId,
  isYouTubeShort,
  getYouTubeThumbnail,
  getYouTubeEmbedUrl,
} from "@/lib/videoUtils";

interface VideoPlayerProps {
  videoId?: string | null;
  url?: string | null;
  title?: string;
  className?: string;
  rounded?: string;
}

export function VideoPlayer({
  videoId,
  url,
  title,
  className = "",
  rounded = "rounded-2xl",
}: VideoPlayerProps) {
  const [playing, setPlaying] = useState(false);

  const id = videoId || (url ? extractYouTubeId(url) : null);
  if (!id) return null;

  const short = url ? isYouTubeShort(url) : false;
  const thumb = getYouTubeThumbnail(id, "hq");

  if (playing) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-black ${rounded} ${
          short ? "aspect-[9/16] max-w-xs mx-auto" : "aspect-video"
        } ${className}`}
      >
        <iframe
          src={getYouTubeEmbedUrl(id)}
          title={title || "Showcase video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className={`group relative block w-full overflow-hidden bg-gray-900 text-left ${rounded} shadow-md transition-transform active:scale-[0.99] ${
        short ? "aspect-[9/16] max-w-xs mx-auto" : "aspect-video"
      } ${className}`}
      aria-label={`Play video${title ? `: ${title}` : ""}`}
    >
      <img
        src={thumb}
        alt={title || "Video thumbnail"}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {/* Dark gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/20" />

      {/* Play button */}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[var(--nexora-navy)] shadow-xl transition-transform duration-300 group-hover:scale-110 sm:h-16 sm:w-16">
          <Play size={26} fill="currentColor" className="ml-1" />
        </span>
      </span>

      {/* Bottom label */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3">
        <span className="truncate rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
          {title || "Watch Video"}
        </span>
        <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
          ▶ Video
        </span>
      </div>
    </button>
  );
}