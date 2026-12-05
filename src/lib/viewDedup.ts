// src/lib/viewDedup.ts
// Tracks which items this browser session has already viewed.
// Prevents duplicate view-increments on refresh / back-button nav.

export function hasViewedThisSession(itemType: string, id: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const key = `peza_viewed_${itemType}_${id}`;
    if (sessionStorage.getItem(key)) return true;
    sessionStorage.setItem(key, "1");
    return false;
  } catch {
    return false;
  }
}