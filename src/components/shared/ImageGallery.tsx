// src/components/shared/ImageGallery.tsx
"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";

interface ImageGalleryProps {
  images: string[];
  alt: string;
  onImageClick?: (index: number) => void;
}

export function ImageGallery({ images, alt, onImageClick }: ImageGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const isSwiping = useRef(false);

  if (images.length === 0) return null;

  const hasMultiple = images.length > 1;
  const current = images[Math.min(currentIndex, images.length - 1)];

  const goPrev = () => {
    setCurrentIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  };

  const goNext = () => {
    setCurrentIndex((i) => (i === images.length - 1 ? 0 : i + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    isSwiping.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      isSwiping.current = true;
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const handleImageClick = () => {
    if (isSwiping.current) {
      isSwiping.current = false;
      return;
    }
    onImageClick?.(currentIndex);
  };

  return (
    <div className="mb-3">
      {/* Main viewer */}
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-gray-100"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          onClick={handleImageClick}
          className="absolute inset-0 h-full w-full"
          aria-label={`View ${alt} image ${currentIndex + 1} of ${images.length}`}
        >
          <Image
            src={current}
            alt={`${alt} ${currentIndex + 1}`}
            fill
            priority
            className="object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        </button>

        {/* Expand hint */}
        {onImageClick && (
          <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm">
            <Expand size={14} />
          </div>
        )}

        {/* Counter badge */}
        {hasMultiple && (
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            {currentIndex + 1} / {images.length}
          </div>
        )}

        {/* Arrows */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:bg-white active:scale-95"
              aria-label="Previous image"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:bg-white active:scale-95"
              aria-label="Next image"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip — only when >1 image */}
      {hasMultiple && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((url, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentIndex(i)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition-all sm:h-20 sm:w-20 ${
                i === currentIndex
                  ? "opacity-100 ring-2 ring-[var(--nexora-primary)] ring-offset-2"
                  : "opacity-60 hover:opacity-100"
              }`}
              aria-label={`Show image ${i + 1}`}
            >
              <Image
                src={url}
                alt={`${alt} thumbnail ${i + 1}`}
                fill
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}