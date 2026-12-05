// src/app/housing/[university]/page.tsx
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAllProperties } from "@/services/propertyService";
import { Property } from "@/types/property";
import { universities } from "@/data/universities";
import { HousingCampusClient } from "./HousingCampusClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

// ⭐ Pre-render the known available campuses at build time
export async function generateStaticParams() {
  return universities
    .filter((u) => u.isAvailable)
    .map((u) => ({ university: u.id }));
}

export default async function CampusHousingPage({
  params,
}: {
  params: Promise<{ university: string }>;
}) {
  const { university } = await params;

  // ⭐ Validate campus — 404 for unknown campuses
  const campus = universities.find((u) => u.id === university);
  if (!campus || !campus.isAvailable) {
    notFound();
  }

  // ⭐ Pre-fetch properties for this campus
  let initialProperties: Property[] = [];
  try {
    const all = await getAllProperties();
    initialProperties = all
      .filter(
        (p) =>
          p.universityId === university &&
          !p.adminHidden &&
          p.isActive !== false
      )
      .slice(0, 20);
  } catch (error) {
    console.error(`Campus prefetch failed for ${university}:`, error);
  }

  return (
    <Suspense fallback={<CampusSkeleton />}>
      <HousingCampusClient
        university={university}
        initialProperties={initialProperties}
      />
    </Suspense>
  );
}

function CampusSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
      <p className="text-gray-500">Loading...</p>
    </div>
  );
}