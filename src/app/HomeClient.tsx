// src/app/HomeClient.tsx
"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Sparkles, Home as HomeIcon } from "lucide-react";
import { Navbar } from "@/components/navbar/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { Footer } from "@/components/footer/Footer";
import { LibraryCard } from "@/components/library/LibraryCard";
import {
  CompactServiceCard,
  CompactProductCard,
} from "@/components/home/FeaturedStrip";
import { HomeSearchHero } from "@/components/home/HomeSearchHero";
import { ServiceDoorwaysGrid } from "@/components/home/ServiceDoorwaysGrid";
import { HomeFAQ } from "@/components/home/HomeFAQ";
import { WhyPezaSection } from "@/components/home/WhyPezaSection";
import { getAllServices } from "@/services/serviceService";
import { getAllProducts } from "@/services/productService";
import { getApprovedLibraryEntries } from "@/services/libraryService";
import { optimizeCardImage } from "@/lib/imageUrl";
import { useAuth } from "@/lib/AuthContext";
import type { Property } from "@/types/property";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";
import type { LibraryEntry } from "@/types/library";
import type { Article } from "@/types/article";

const PreferenceModal = dynamic(
  () =>
    import("@/components/find-my-best-house/PreferenceModal").then(
      (mod) => mod.PreferenceModal
    ),
  { ssr: false }
);

const NexoraChat = dynamic(
  () =>
    import("@/components/nexora/NexoraChat").then((mod) => mod.NexoraChat),
  { ssr: false }
);

const LandlordOnboardingModal = dynamic(
  () =>
    import("@/components/landlord/LandlordOnboardingModal").then(
      (mod) => mod.LandlordOnboardingModal
    ),
  { ssr: false }
);

interface HomeClientProps {
  initialProperties: Property[];
  initialServices: Service[];
  initialProducts: Product[];
  initialLibraryEntries: LibraryEntry[];
  initialArticles: Article[];
}

function filterByQuery<T>(
  items: T[],
  query: string,
  getText: (item: T) => string
): T[] {
  const q = query.toLowerCase().trim();
  if (!q) return items;
  return items.filter((item) => getText(item).toLowerCase().includes(q));
}

/* ------------------------------------------------------------------ */
/* Compact Property Card (Matches Services Card perfectly)            */
/* ------------------------------------------------------------------ */
function CompactPropertyCard({ property }: { property: Property }) {
  const image = property.imageUrls?.[0] || property.imageUrl;
  const optimized = image ? optimizeCardImage(image) : null;
  const periodLabel = property.paymentPeriod === "termly" ? "/term" : "/mo";

  return (
    <Link
      href={`/property/${property.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all hover:-translate-y-1 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-50">
        {optimized ? (
          <img
            src={optimized}
            alt={property.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-300">
            <HomeIcon size={24} />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <p className="line-clamp-2 text-[13px] font-semibold leading-tight text-gray-900 group-hover:text-[var(--nexora-primary)] transition-colors">
          {property.title}
        </p>
        <div className="mt-2 flex items-baseline gap-0.5">
          <span className="text-[10px] font-bold text-[var(--nexora-navy)]">K</span>
          <span className="text-base font-extrabold text-[var(--nexora-navy)] leading-none">
            {property.price?.toLocaleString()}
          </span>
          <span className="ml-1 text-[10px] font-medium text-gray-400">{periodLabel}</span>
        </div>
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Reusable horizontal strip (Housing / services / marketplace / lib) */
/* ------------------------------------------------------------------ */

interface StripSectionProps<T> {
  title: string;
  subtitle: string;
  href: string;
  seeAllLabel: string;
  emptyText: string;
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  cardWidth?: string;
}

function StripSection<T>({
  title,
  subtitle,
  href,
  seeAllLabel,
  emptyText,
  items,
  getKey,
  renderItem,
  cardWidth = "w-[140px] sm:w-[190px]",
}: StripSectionProps<T>) {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-3 sm:pt-6">
      <div className="mb-2 flex items-end justify-between gap-3 px-0.5 sm:mb-4 sm:px-1">
        <div className="min-w-0">
          <h2 className="text-base font-extrabold tracking-tight text-[var(--nexora-navy)] sm:text-2xl">
            {title}
          </h2>
          <p className="mt-0.5 truncate text-[11px] font-medium text-gray-700 sm:mt-1 sm:text-sm">
            {subtitle}
          </p>
        </div>
        <Link
          href={href}
          className="flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--nexora-primary)] hover:underline sm:text-sm"
        >
          <span className="sm:hidden">See all</span>
          <span className="hidden sm:inline">{seeAllLabel}</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-blue-100 bg-white p-4 text-center shadow-sm sm:p-6">
          <p className="text-xs text-gray-500 sm:text-sm">{emptyText}</p>
          <Link
            href={href}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--nexora-primary)] hover:underline sm:text-sm"
          >
            {seeAllLabel} <ArrowRight size={13} />
          </Link>
        </div>
      ) : (
        <div
          className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 pt-0.5 [scrollbar-width:none] sm:gap-3 sm:pb-4 [&::-webkit-scrollbar]:hidden"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {items.map((item) => (
            <div
              key={getKey(item)}
              className={`${cardWidth} shrink-0 snap-start`}
            >
              {renderItem(item)}
            </div>
          ))}
          <Link
            href={href}
            className={`${cardWidth} flex shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[var(--nexora-navy)] to-slate-900 p-3 text-center text-white shadow-md transition-transform hover:scale-[1.02]`}
          >
            <span className="text-xs font-bold sm:text-sm">{seeAllLabel}</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </section>
  );
}

export function HomeClient({
  initialProperties,
  initialServices,
  initialProducts,
  initialLibraryEntries,
}: HomeClientProps) {
  const { user } = useAuth();

  const [properties] = useState<Property[]>(initialProperties);
  const [services, setServices] = useState<Service[]>(initialServices);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [libraryEntries, setLibraryEntries] =
    useState<LibraryEntry[]>(initialLibraryEntries);

  const [searchQuery, setSearchQuery] = useState("");
  const [showFindModal, setShowFindModal] = useState(false);

  const isStudent = user?.role === "student";

  // Client fallbacks if the server sent nothing
  useEffect(() => {
    if (initialServices.length > 0) return;
    let active = true;
    getAllServices()
      .then((data) => {
        if (active) setServices(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialServices.length]);

  useEffect(() => {
    if (initialProducts.length > 0) return;
    let active = true;
    getAllProducts()
      .then((data) => {
        if (active) setProducts(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialProducts.length]);

  useEffect(() => {
    if (initialLibraryEntries.length > 0) return;
    let active = true;
    getApprovedLibraryEntries()
      .then((data) => {
        if (active) setLibraryEntries(data as LibraryEntry[]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialLibraryEntries.length]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("openModal") === "true") setShowFindModal(true);
  }, []);

  useEffect(() => {
    const handleOpenModal = () => setShowFindModal(true);
    window.addEventListener("openFindModal", handleOpenModal);
    return () => window.removeEventListener("openFindModal", handleOpenModal);
  }, []);

  // A missing status counts as available
  const visibleProperties = useMemo(
    () => properties.filter((p) => p.isActive !== false && !p.adminHidden),
    [properties]
  );
  const visibleServices = useMemo(
    () =>
      services.filter(
        (s) => !s.adminHidden && (s.status ?? "available") === "available"
      ),
    [services]
  );
  const visibleProducts = useMemo(
    () =>
      products.filter(
        (p) => !p.adminHidden && (p.status ?? "available") === "available"
      ),
    [products]
  );

  const filteredProperties = useMemo(
    () =>
      filterByQuery(
        visibleProperties,
        searchQuery,
        (p) => `${p.title} ${p.location} ${p.price}`
      ).slice(0, 10),
    [visibleProperties, searchQuery]
  );

  const filteredServices = useMemo(
    () =>
      filterByQuery(
        visibleServices,
        searchQuery,
        (s) => `${s.title} ${s.category || ""}`
      ).slice(0, 10),
    [visibleServices, searchQuery]
  );

  const filteredProducts = useMemo(
    () =>
      filterByQuery(
        visibleProducts,
        searchQuery,
        (p) => `${p.name} ${p.category || ""}`
      ).slice(0, 10),
    [visibleProducts, searchQuery]
  );

  const filteredLibrary = useMemo(
    () =>
      filterByQuery(
        libraryEntries,
        searchQuery,
        (e) => `${e.title} ${e.courseCode || ""} ${e.description || ""}`
      ).slice(0, 10),
    [libraryEntries, searchQuery]
  );

  const emptyMessage = (kind: string) =>
    searchQuery
      ? `No ${kind} matching "${searchQuery}"`
      : `New ${kind} every day — check back soon.`;

  return (
    <main className="flex min-h-screen flex-col bg-slate-300">
      <Navbar />
      <AnnouncementBanner />

      <HomeSearchHero
        query={searchQuery}
        onQueryChange={setSearchQuery}
        greeting={
          user?.fullName ? `Hi ${user.fullName.split(" ")[0]} 👋` : undefined
        }
      />

      {isStudent && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-3">
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-3 sm:flex-row sm:items-center sm:p-5">
            <div>
              <h3 className="text-sm font-semibold text-[var(--nexora-navy)] sm:text-lg">
                🧭 Find My Best House
              </h3>
              <p className="text-xs text-gray-600 sm:text-sm">
                Tell us what matters to you. We&apos;ll find your best matches.
              </p>
            </div>
            <button
              onClick={() => setShowFindModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--nexora-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--nexora-primary-hover)] sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <Sparkles size={15} />
              Get Started
            </button>
          </div>
        </div>
      )}

      {/* ⭐ Housing - Now uses StripSection and CompactPropertyCard */}
      <StripSection
        title="Student housing near your campus"
        subtitle="Verified rooms from K400/month"
        href="/housing/unza"
        seeAllLabel="See all housing"
        emptyText={emptyMessage("rooms")}
        items={filteredProperties}
        getKey={(p) => p.id}
        renderItem={(p) => <CompactPropertyCard property={p} />}
      />

      <StripSection
        title="Services on campus"
        subtitle="Barbers, printers, tutors — book in minutes"
        href="/services"
        seeAllLabel="See all services"
        emptyText={emptyMessage("services")}
        items={filteredServices}
        getKey={(s) => s.id}
        renderItem={(s) => <CompactServiceCard service={s} />}
      />

      <StripSection
        title="Marketplace"
        subtitle="Buy & sell with students near you"
        href="/marketplace"
        seeAllLabel="See all products"
        emptyText={emptyMessage("products")}
        items={filteredProducts}
        getKey={(p) => p.id}
        renderItem={(p) => <CompactProductCard product={p} />}
      />

      <StripSection
        title="Free study library"
        subtitle="200+ past papers, notes & guides"
        href="/library"
        seeAllLabel="See all materials"
        emptyText={emptyMessage("materials")}
        items={filteredLibrary}
        getKey={(e) => e.id}
        renderItem={(e) => (
          <LibraryCard entry={e} variant="horizontal" isSaved={false} />
        )}
        cardWidth="w-[150px] sm:w-[200px]"
      />

      <ServiceDoorwaysGrid />
      <WhyPezaSection />
      <HomeFAQ />
      <Footer />

      <NexoraChat />

      {showFindModal && (
        <PreferenceModal
          isOpen={showFindModal}
          onClose={() => setShowFindModal(false)}
        />
      )}

      {user && user.role === "landlord" && (
        <LandlordOnboardingModal
          landlordName={
            user.fullName || user.email?.split("@")[0] || "Landlord"
          }
        />
      )}
    </main>
  );
}