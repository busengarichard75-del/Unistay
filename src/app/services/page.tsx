// src/app/services/page.tsx
import { Suspense } from "react";
import { getAllServices } from "@/services/serviceService";
import { Service } from "@/types/service";
import { ServicesClient } from "./ServicesClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

export default async function ServicesPage() {
  let initialServices: Service[] = [];
  try {
    const all = await getAllServices();
    initialServices = all
      .filter((s) => !s.adminHidden)
      .slice(0, 20);
  } catch (error) {
    console.error("Services prefetch failed:", error);
  }

  return (
    <Suspense fallback={<ServicesSkeleton />}>
      <ServicesClient initialServices={initialServices} />
    </Suspense>
  );
}

function ServicesSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
      <p className="text-gray-500">Loading...</p>
    </div>
  );
}