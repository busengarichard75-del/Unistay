// src/components/home/FeaturedRow.tsx
"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

interface FeaturedRowProps<T> {
  title: string;
  subtitle: string;
  seeAllHref: string;
  seeAllLabel?: string;
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  emptyMessage?: string;
}

export function FeaturedRow<T>({
  title,
  subtitle,
  seeAllHref,
  seeAllLabel = "See all",
  items,
  getKey,
  renderItem,
  emptyMessage = "New listings every day — check back soon.",
}: FeaturedRowProps<T>) {
  return (
    <section className="container-wide pt-8 pb-2">
      <div className="mb-4 flex items-end justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--nexora-navy)] sm:text-2xl">
            {title}
          </h2>
          <p className="mt-1 text-xs font-medium text-gray-500 sm:text-sm">
            {subtitle}
          </p>
        </div>
        <Link
          href={seeAllHref}
          className="hidden shrink-0 items-center gap-1 text-sm font-bold text-[var(--nexora-primary)] hover:underline sm:flex"
        >
          {seeAllLabel} <ArrowRight size={14} />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white via-blue-50/40 to-white p-6 text-center">
          <p className="text-sm text-gray-500">{emptyMessage}</p>
          <Link
            href={seeAllHref}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--nexora-primary)] hover:underline"
          >
            Browse {seeAllLabel.toLowerCase()} <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile: horizontal scroll. Desktop: grid. */}
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((item) => (
              <div
                key={getKey(item)}
                className="w-[160px] shrink-0 snap-start"
              >
                {renderItem(item)}
              </div>
            ))}
          </div>
          <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((item) => (
              <div key={getKey(item)}>{renderItem(item)}</div>
            ))}
          </div>
        </>
      )}

      <div className="mt-3 text-center sm:hidden">
        <Link
          href={seeAllHref}
          className="inline-flex items-center gap-1 text-sm font-bold text-[var(--nexora-primary)] hover:underline"
        >
          {seeAllLabel} <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}