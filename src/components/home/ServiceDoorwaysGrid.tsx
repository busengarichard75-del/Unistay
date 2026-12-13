// src/components/home/ServiceDoorwaysGrid.tsx
"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface Doorway {
  emoji: string;
  title: string;
  description: string;
  href: string;
  ctaText: string;
  gradient: string;
}

const DOORWAYS: Doorway[] = [
  {
    emoji: "💰",
    title: "Campus Cost Calculator",
    description:
      "Know your real monthly cost before you move. Rent, food, ZESCO tariffs, and transport — all in one estimate.",
    href: "/cost-of-living",
    ctaText: "Open calculator",
    gradient: "from-emerald-400 to-teal-500",
  },
  {
    emoji: "🗺",
    title: "Peza Map",
    description:
      "See your campus, landmarks, and nearby service providers on a live interactive map built for Zambian students.",
    href: "/map",
    ctaText: "Open map",
    gradient: "from-blue-400 to-indigo-500",
  },
  {
    emoji: "📰",
    title: "Peza ZM Insights",
    description:
      "Guides, tips, and stories for Zambian students — how to find a room, budget for campus, and make the most of student life.",
    href: "/articles",
    ctaText: "Read insights",
    gradient: "from-orange-400 to-pink-500",
  },
  {
    emoji: "👥",
    title: "Find a Partner",
    description:
      "Study partner, roommate, or someone to share your campus journey with. Find students who match what you're looking for.",
    href: "/campus-match",
    ctaText: "Find a partner",
    gradient: "from-purple-400 to-fuchsia-500",
  },
];

export function ServiceDoorwaysGrid() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-8 pb-4">
      <div className="mb-4 px-1">
        <h2 className="text-xl font-extrabold tracking-tight text-[var(--nexora-navy)] sm:text-2xl">
          More tools for campus life
        </h2>
        <p className="mt-1 text-xs font-medium text-gray-700 sm:text-sm">
          Everything else you need to plan, save, and connect.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {DOORWAYS.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            className="group relative flex flex-row items-center gap-4 overflow-hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-all duration-300 hover:border-gray-300 hover:shadow-md sm:flex-col sm:items-start sm:justify-between sm:p-6 sm:hover:-translate-y-1 sm:hover:shadow-xl"
          >
            {/* Subtle background glow effect on hover (Desktop only) */}
            <div
              className={`absolute -right-10 -top-10 hidden h-32 w-32 rounded-full bg-gradient-to-br ${d.gradient} opacity-0 blur-3xl transition-opacity duration-500 sm:block sm:group-hover:opacity-20`}
            />

            {/* Icon */}
            <span
              className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${d.gradient} text-2xl shadow-sm ring-4 ring-white`}
              aria-hidden="true"
            >
              {d.emoji}
            </span>

            {/* Title & Description */}
            <div className="relative z-10 flex-1 min-w-0">
              <h3 className="text-[15px] font-bold text-[var(--nexora-navy)] sm:mt-4 sm:text-lg">
                {d.title}
              </h3>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-gray-600 sm:mt-2 sm:line-clamp-none sm:text-sm">
                {d.description}
              </p>
              
              {/* Mobile-only CTA text */}
              <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--nexora-primary)] sm:hidden">
                {d.ctaText} <ArrowRight size={12} />
              </span>
            </div>

            {/* Desktop-only Bottom Button Row */}
            <span className="relative z-10 mt-5 hidden w-full items-center justify-between border-t border-gray-100 pt-4 text-sm font-bold text-[var(--nexora-primary)] sm:flex sm:group-hover:text-[var(--nexora-primary-hover)]">
              {d.ctaText}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 transition-transform group-hover:translate-x-1 group-hover:bg-[var(--nexora-primary)] group-hover:text-white">
                <ArrowRight size={14} />
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}