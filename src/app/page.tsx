// src/app/page.tsx
import { Suspense } from "react";
import { getHomePageData } from "@/services/homeDataService.server";
import { HomeClient } from "./HomeClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

export default async function Home() {
  const homeData = await getHomePageData();

  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeClient
        initialProperties={homeData.properties.slice(0, 4)}
        initialServices={homeData.services.slice(0, 6)}
        initialProducts={homeData.products.slice(0, 6)}
        initialLibraryEntries={homeData.libraryEntries.slice(0, 6)}
        initialArticles={homeData.articles.slice(0, 2)}
      />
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