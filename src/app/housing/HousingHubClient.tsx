// src/app/housing/HousingHubClient.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { UniversityFilter } from "@/components/shared/UniversityFilter";
import { PropertyCard } from "@/components/property/PropertyCard";
import { getAllProperties } from "@/services/propertyService";
import { Property } from "@/types/property";
import { Home, Search } from "lucide-react";

interface HousingHubClientProps {
  initialProperties: Property[];
}

export function HousingHubClient({ initialProperties }: HousingHubClientProps) {
  const [properties, setProperties] = useState<Property[]>(initialProperties);
  const [isFetching, setIsFetching] = useState(initialProperties.length === 0);
  const [selectedUni, setSelectedUni] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Client fetch fallback (standard pattern in this app)
  useEffect(() => {
    if (initialProperties.length > 0) return;
    let active = true;
    getAllProperties()
      .then((data) => {
        if (active) {
          setProperties(data);
          setIsFetching(false);
        }
      })
      .catch(() => {
        if (active) setIsFetching(false);
      });
    return () => {
      active = false;
    };
  }, [initialProperties.length]);

  const filtered = useMemo(() => {
    let list = properties.filter((p) => p.isActive !== false && !p.adminHidden);

    if (selectedUni) {
      list = list.filter((p) => p.universityId === selectedUni);
    }

    if (query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter((p) =>
        `${p.title} ${p.location}`.toLowerCase().includes(q)
      );
    }

    return list;
  }, [properties, selectedUni, query]);

  return (
    <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
      <Navbar />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 flex-1">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-[var(--nexora-navy)] sm:text-3xl">
            Student Housing across Zambia
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Browse verified rooms and boarding houses near your campus.
          </p>
        </div>

        {/* Search Bar */}
        <div className="mb-5">
          <div className="flex items-center rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm focus-within:border-[var(--nexora-primary)] focus-within:ring-2 focus-within:ring-[var(--nexora-primary)]/15">
            <Search size={18} className="text-gray-400" />
            <input
              type="text"
              placeholder="Search by location or property name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent px-2 text-sm outline-none placeholder:text-gray-400"
            />
          </div>
        </div>

        {/* University Filter */}
        <div className="mb-6">
          <UniversityFilter selected={selectedUni} onChange={setSelectedUni} />
        </div>

        {/* Listings Grid */}
        {isFetching ? (
          <div className="flex justify-center py-20">
            <p className="text-sm text-gray-500">Loading properties...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[var(--nexora-primary)]">
              <Home size={28} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">No properties found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {selectedUni || query
                ? "Try adjusting your filters or search query."
                : "New rooms are added daily — check back soon."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  );
}