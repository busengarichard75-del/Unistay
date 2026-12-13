// src/components/home/RotatingBanner.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface BannerSlide {
  key: string;
  emoji: string;
  heading: string;
  description: string;
  imageUrl?: string;
  preview?: {
    imageUrl?: string;
    title: string;
    meta: string;
    href?: string;
  };
  ctaText: string;
  ctaHref: string;
}

interface RotatingBannerProps {
  slides: BannerSlide[];
  autoRotateMs?: number;
}

// Overlays are built from the theme's navy so the banner follows your palette.
const OVERLAY_SIDE =
  "linear-gradient(to right, var(--nexora-navy) 0%, color-mix(in srgb, var(--nexora-navy) 88%, transparent) 45%, color-mix(in srgb, var(--nexora-navy) 30%, transparent) 100%)";
const OVERLAY_BOTTOM =
  "linear-gradient(to top, color-mix(in srgb, var(--nexora-navy) 90%, transparent) 0%, transparent 55%, color-mix(in srgb, var(--nexora-navy) 30%, transparent) 100%)";

export function RotatingBanner({
  slides,
  autoRotateMs = 6000,
}: RotatingBannerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Keep the index valid if the number of slides changes.
  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, autoRotateMs);
    return () => clearInterval(timer);
  }, [paused, slides.length, autoRotateMs]);

  if (!slides || slides.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Peza services"
      className="mx-auto w-full max-w-7xl px-4 pt-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded-3xl bg-[var(--nexora-navy)] shadow-2xl">
        <div className="relative min-h-[340px] sm:min-h-[500px]">
          {slides.map((slide, i) => {
            const active = i === index;
            return (
              <article
                key={slide.key}
                aria-label={`Slide ${i + 1} of ${slides.length}: ${slide.heading}`}
                aria-hidden={!active}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  active
                    ? "z-10 opacity-100"
                    : "pointer-events-none z-0 opacity-0"
                }`}
              >
                {slide.imageUrl ? (
                  <>
                    <img
                      src={slide.imageUrl}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div
                      className="absolute inset-0"
                      style={{ backgroundImage: OVERLAY_SIDE }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{ backgroundImage: OVERLAY_BOTTOM }}
                    />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[var(--nexora-navy)] to-slate-900" />
                )}

                <div className="relative flex h-full min-h-[340px] flex-col justify-between p-6 sm:min-h-[500px] sm:p-12">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-2xl backdrop-blur-sm">
                      {slide.emoji}
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">
                        Slide {i + 1} of {slides.length}
                      </p>
                      <p className="text-xs font-semibold text-white/90">
                        Peza ZM
                      </p>
                    </div>
                  </div>

                  <div className="grid items-end gap-6 sm:grid-cols-5">
                    <div className="sm:col-span-3">
                      <h2 className="text-2xl font-extrabold leading-tight text-white sm:text-4xl">
                        {slide.heading}
                      </h2>
                      <p className="mt-3 max-w-md text-sm text-white/80 sm:text-base">
                        {slide.description}
                      </p>
                      <Link
                        href={slide.ctaHref}
                        tabIndex={active ? 0 : -1}
                        className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--nexora-primary)] px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-[var(--nexora-primary-hover)] sm:mt-6"
                      >
                        {slide.ctaText}
                        <ArrowRight size={16} />
                      </Link>
                    </div>

                    {slide.preview && (
                      <div className="ml-auto hidden w-full max-w-xs sm:col-span-2 sm:block">
                        <PreviewCard
                          preview={slide.preview}
                          fallbackEmoji={slide.emoji}
                          fallbackHref={slide.ctaHref}
                          focusable={active}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2">
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}: ${slide.heading}`}
              aria-current={i === index}
              className={`h-1.5 rounded-full transition-all ${
                i === index
                  ? "w-8 bg-white"
                  : "w-2 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function PreviewCard({
  preview,
  fallbackEmoji,
  fallbackHref,
  focusable,
}: {
  preview: NonNullable<BannerSlide["preview"]>;
  fallbackEmoji: string;
  fallbackHref: string;
  focusable: boolean;
}) {
  const href = preview.href || fallbackHref;

  return (
    <Link
      href={href}
      tabIndex={focusable ? 0 : -1}
      className="block rounded-2xl border border-white/20 bg-white/10 p-3 shadow-2xl backdrop-blur-md transition-colors hover:bg-white/20"
    >
      {preview.imageUrl ? (
        <img
          src={preview.imageUrl}
          alt=""
          className="mb-3 aspect-[4/3] w-full rounded-xl object-cover"
        />
      ) : (
        <div className="mb-3 flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-white/10">
          <span className="text-4xl">{fallbackEmoji}</span>
        </div>
      )}
      <p className="line-clamp-2 text-sm font-bold leading-tight text-white">
        {preview.title}
      </p>
      <p className="mt-1 line-clamp-1 text-xs text-white/70">{preview.meta}</p>
    </Link>
  );
}