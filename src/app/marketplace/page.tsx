// src/app/marketplace/page.tsx
import { Suspense } from "react";
import { getAllProducts } from "@/services/productService";
import { Product } from "@/types/product";
import { MarketplaceClient } from "./MarketplaceClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

export default async function MarketplacePage() {
  let initialProducts: Product[] = [];
  try {
    const all = await getAllProducts();
    initialProducts = all
      .filter((p) => !p.adminHidden)
      .slice(0, 20);
  } catch (error) {
    console.error("Marketplace prefetch failed:", error);
  }

  return (
    <Suspense fallback={<MarketplaceSkeleton />}>
      <MarketplaceClient initialProducts={initialProducts} />
    </Suspense>
  );
}

function MarketplaceSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
      <p className="text-gray-500">Loading...</p>
    </div>
  );
}