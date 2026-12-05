// src/lib/analyticsEvents.ts
import type { AnalyticsVertical } from "./analyticsIdentity";

// ─── GA4 bridge ─────────────────────────────────────────────
declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
  }
}

function gaEvent(name: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  const gtag = window.gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", name, params || {});
  } catch {
    // silent — GA4 failure must never break the app
  }
}

// Map internal action → GA4 event name + params
function toGa4Event(
  action: AnalyticsAction,
  targetId: string | null | undefined,
  meta: Record<string, unknown> | null | undefined
): { name: string; params: Record<string, unknown> } | null {
  const itemId = targetId || (meta?.item_id as string) || undefined;
  const university =
    (meta?.university as string) || (meta?.universityId as string) || undefined;

  switch (action) {
    case "user_signup":
      return {
        name: "sign_up",
        params: {
          method: (meta?.method as string) || "email",
          role: "student",
        },
      };

    case "provider_signup":
      return {
        name: "sign_up",
        params: {
          method: (meta?.method as string) || "email",
          role: "provider",
        },
      };

    case "view_property":
      return {
        name: "view_listing",
        params: { item_id: itemId, item_type: "property", university },
      };

    case "view_service":
      return {
        name: "view_listing",
        params: { item_id: itemId, item_type: "service", university },
      };

    case "view_product":
      return {
        name: "view_listing",
        params: { item_id: itemId, item_type: "product", university },
      };

    case "service_whatsapp_click":
      return {
        name: "whatsapp_click",
        params: { item_id: itemId, item_type: "service", university },
      };

    case "product_whatsapp_click":
      return {
        name: "whatsapp_click",
        params: { item_id: itemId, item_type: "product", university },
      };

    case "property_whatsapp_click":
      return {
        name: "whatsapp_click",
        params: { item_id: itemId, item_type: "property", university },
      };

    case "booking_request":
      return {
        name: "booking_request",
        params: { item_id: itemId, item_type: "booking", university },
      };

    case "library_unlock":
      return {
        name: "library_unlock",
        params: { item_id: itemId, item_type: "library", university },
      };

    default:
      return null;
  }
}

// ─── Event actions (full catalogue) ─────────────────────────
export type AnalyticsAction =
  | "page_view"
  | "search"
  | "view_property"
  | "booking_request"
  | "booking_approved"
  | "booking_confirmed"
  | "view_service"
  | "service_whatsapp_click"
  | "view_product"
  | "product_whatsapp_click"
  | "property_whatsapp_click"
  | "view_library_entry"
  | "download_library_entry"
  | "library_share"
  | "library_unlock"
  | "view_provider_shop"
  | "provider_signup"
  | "listing_created"
  | "boost_requested"
  | "wishlist_add"
  | "wishlist_remove"
  | "share_click"
  | "report_submitted"
  | "user_signup"
  | "user_login";

export interface TrackEventInput {
  action: AnalyticsAction;
  vertical?: AnalyticsVertical;
  targetId?: string;
  meta?: Record<string, unknown>;
}

// ─── THE MAIN API ───────────────────────────────────────────
// ⚠️ Firestore writes REMOVED — GA4 is the source of truth.
// Historic data in `analytics_events` remains readable via getEventStats().
export function trackEvent(
  input: TrackEventInput,
  _user?: { uid?: string | null; role?: string | null } | null
): void {
  if (typeof window === "undefined") return;

  // ── GA4 (non-blocking, safe) ──
  const ga = toGa4Event(input.action, input.targetId, input.meta);
  if (ga) gaEvent(ga.name, ga.params);
}

// ─── Convenience wrappers ───────────────────────────────────
export function trackPageView(
  _pathname: string,
  user?: { uid?: string | null; role?: string | null } | null
): void {
  trackEvent({ action: "page_view" }, user);
}

export function trackSearch(
  keyword: string,
  context: { vertical?: AnalyticsVertical } = {},
  user?: { uid?: string | null; role?: string | null } | null
): void {
  const trimmed = keyword.trim();
  if (!trimmed) return;
  trackEvent(
    {
      action: "search",
      vertical: context.vertical,
      meta: { keyword: trimmed.slice(0, 60) },
    },
    user
  );
}

export function trackDetailView(
  kind: "property" | "service" | "product" | "library",
  targetId: string,
  user?: { uid?: string | null; role?: string | null } | null,
  meta?: Record<string, unknown>
): void {
  const map = {
    property: "view_property",
    service: "view_service",
    product: "view_product",
    library: "view_library_entry",
  } as const;

  trackEvent({ action: map[kind], targetId, meta }, user);
}

export function trackWhatsAppClick(
  kind: "service" | "product" | "property",
  targetId: string,
  user?: { uid?: string | null; role?: string | null } | null,
  meta?: Record<string, unknown>
): void {
  const actionMap = {
    service: "service_whatsapp_click",
    product: "product_whatsapp_click",
    property: "property_whatsapp_click",
  } as const;

  trackEvent(
    {
      action: actionMap[kind],
      targetId,
      meta,
    },
    user
  );
}