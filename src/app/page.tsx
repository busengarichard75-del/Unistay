// src/app/page.tsx
import { Suspense } from "react";
import { getAllProperties } from "@/services/propertyService";
import { Property } from "@/types/property";
import { HomeClient } from "./HomeClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

export default async function Home() {
  // ⭐ Pre-fetch first 20 properties on the server
  let initialProperties: Property[] = [];
  try {
    const all = await getAllProperties();
    initialProperties = all.slice(0, 20);
  } catch (error) {
    console.error("Homepage prefetch failed:", error);
    // Fall through with empty array — client will retry
  }

  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeClient initialProperties={initialProperties} />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
      <p className="text-gray-500">Loading...</p>
    </div>
  );
}