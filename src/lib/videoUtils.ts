// src/lib/videoUtils.ts

/**
 * Extract YouTube video ID from any common URL format:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 */
export function extractYouTubeId(input: string): string | null {
  if (!input) return null;
  const url = input.trim();

  // Direct ID (11 chars)
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;

  try {
    const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);

    // youtu.be/ID
    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    // youtube.com/watch?v=ID
    const v = parsed.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

    // youtube.com/shorts/ID or /embed/ID or /live/ID
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parts.length >= 2 &&
      ["shorts", "embed", "live", "v"].includes(parts[0])
    ) {
      const id = parts[1];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
  } catch {
    return null;
  }

  return null;
}

export function isYouTubeShort(urlOrId: string): boolean {
  return /youtube\.com\/shorts\//i.test(urlOrId) || /\/shorts\//i.test(urlOrId);
}

export function getYouTubeThumbnail(
  videoId: string,
  quality: "hq" | "sd" | "max" = "hq"
): string {
  if (quality === "max") {
    return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  }
  if (quality === "sd") {
    return `https://img.youtube.com/vi/${videoId}/sddefault.jpg`;
  }
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;
}

export const VIDEO_TYPES = [
  { id: "property_walkthrough", label: "Property Walkthrough", emoji: "🏠", forKind: "property" },
  { id: "service_demo", label: "Service Demo", emoji: "🛠️", forKind: "service" },
  { id: "product_showcase", label: "Product Showcase", emoji: "🛒", forKind: "product" },
] as const;

export type VideoTypeId = (typeof VIDEO_TYPES)[number]["id"];

export function getVideoTypeLabel(id?: string | null): string {
  const found = VIDEO_TYPES.find((t) => t.id === id);
  return found ? `${found.emoji} ${found.label}` : "🎥 Video";
}