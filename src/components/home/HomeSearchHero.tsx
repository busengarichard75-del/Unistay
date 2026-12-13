// src/components/home/HomeSearchHero.tsx
"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { HeroHeadline } from "@/components/hero/HeroHeadline";

interface HomeSearchHeroProps {
  query: string;
  onQueryChange: (q: string) => void;
  greeting?: string;
}

const CHIPS = [
  { emoji: "🏠", label: "Housing", href: "/housing/unza" },
  { emoji: "🛠", label: "Services", href: "/services" },
  { emoji: "🛒", label: "Market", href: "/marketplace" },
  { emoji: "📚", label: "Library", href: "/library" },
  { emoji: "💰", label: "Cost", href: "/cost-of-living" },
  { emoji: "🗺", label: "Map", href: "/map" },
  { emoji: "📰", label: "Insights", href: "/articles" },
  { emoji: "👥", label: "Match", href: "/campus-match" },
];

function detectIntent(
  query: string
): "services" | "marketplace" | "library" | "accommodation" {
  const q = query.toLowerCase();
  if (
    [
      "barber", "salon", "haircut", "print", "printing", "photo",
      "photography", "repair", "tech", "food", "meal", "catering",
      "transport", "delivery", "clean", "laundry", "tutor",
    ].some((k) => q.includes(k))
  )
    return "services";
  if (
    [
      "phone", "laptop", "buy", "sell", "furniture", "book", "books",
      "table", "chair", "gadget", "electronic", "used", "second",
    ].some((k) => q.includes(k))
  )
    return "marketplace";
  if (
    [
      "paper", "past paper", "notes", "guide", "calculus", "math",
      "physics", "chemistry", "biology", "study",
    ].some((k) => q.includes(k))
  )
    return "library";
  return "accommodation";
}

export function HomeSearchHero({
  query,
  onQueryChange,
  greeting,
}: HomeSearchHeroProps) {
  const router = useRouter();

  const handleSearch = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const intent = detectIntent(trimmed);
    const q = encodeURIComponent(trimmed);
    if (intent === "services") router.push(`/services?q=${q}`);
    else if (intent === "marketplace") router.push(`/marketplace?q=${q}`);
    else if (intent === "library") router.push(`/library?q=${q}`);
    else router.push(`/housing/unza?q=${q}`);
  }, [query, router]);

  return (
    <section className="w-full bg-transparent px-4 py-4 sm:py-10">
      <div className="mx-auto max-w-3xl text-center">
        {greeting && (
          <p className="mb-1 text-xs font-medium text-[var(--nexora-primary)] sm:mb-2 sm:text-sm">
            {greeting}
          </p>
        )}
        
        {/* ⭐ The changing text component is now here */}
        <h1 className="text-xl font-bold leading-tight tracking-tight text-[var(--nexora-navy)] sm:text-5xl">
          <HeroHeadline />
        </h1>

        <p className="mx-auto mt-1.5 line-clamp-2 max-w-2xl text-xs text-gray-700 sm:mt-4 sm:line-clamp-none sm:text-lg">
          Rooms, services, past papers, cost calculator, campus map, insights,
          and partner matching — all verified for your campus.
        </p>

        <div className="mx-auto mt-3 max-w-xl sm:mt-7">
          <div className="flex items-center overflow-hidden rounded-full border-2 border-[var(--nexora-primary)] bg-white shadow-sm focus-within:ring-4 focus-within:ring-[var(--nexora-primary)]/20">
            <div className="flex items-center pl-3 pr-1 text-[var(--nexora-primary)]">
              <Search size={16} className="shrink-0" />
            </div>
            <input
              id="global-search"
              name="global-search"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              placeholder="Try: barber, used phone, room under 1500…"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400 sm:py-3 sm:text-base"
              aria-label="Search anything on Peza"
            />
            <button
              onClick={handleSearch}
              disabled={!query.trim()}
              className="m-1 rounded-full bg-[var(--nexora-primary)] px-4 py-1 text-xs font-semibold text-white transition-colors hover:bg-[var(--nexora-primary-hover)] disabled:opacity-50 sm:px-5 sm:py-1.5 sm:text-sm"
            >
              Search
            </button>
          </div>
        </div>

        <nav
          aria-label="Quick access to all services"
          className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:mt-5 sm:flex-wrap sm:justify-center sm:gap-2 [&::-webkit-scrollbar]:hidden"
        >
          {CHIPS.map((chip) => (
            <a
              key={chip.href}
              href={chip.href}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 transition-colors hover:border-[var(--nexora-primary)] hover:text-[var(--nexora-primary)] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
            >
              <span aria-hidden="true">{chip.emoji}</span>
              <span>{chip.label}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}