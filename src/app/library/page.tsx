// src/app/library/page.tsx
import { Suspense } from "react";
import { getApprovedLibraryEntries } from "@/services/libraryService";
import { LibraryEntry } from "@/types/library";
import { LibraryClient } from "./LibraryClient";

// ⭐ ISR — regenerate every 60 seconds
export const revalidate = 60;

export default async function LibraryPage() {
  let initialEntries: LibraryEntry[] = [];
  try {
    const all = await getApprovedLibraryEntries();
    initialEntries = (all as LibraryEntry[]).slice(0, 20);
  } catch (error) {
    console.error("Library prefetch failed:", error);
  }

  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <LibraryClient initialEntries={initialEntries} />
    </Suspense>
  );
}

function LibrarySkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9]">
      <p className="text-gray-500">Loading...</p>
    </div>
  );
}