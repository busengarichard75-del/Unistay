// src/lib/featureFlags.ts

export interface FeatureFlags {
  marketplace: boolean;
  services: boolean;
  housing: boolean;
  library: boolean;
  signups: boolean;
  whatsapp_buttons: boolean;
}

export const DEFAULT_FEATURES: FeatureFlags = {
  marketplace: true,
  services: true,
  housing: true,
  library: true,
  signups: true,
  whatsapp_buttons: true,
};

export interface FeatureMeta {
  id: keyof FeatureFlags;
  label: string;
  description: string;
  icon: string;
}

export const FEATURE_META: FeatureMeta[] = [
  {
    id: "marketplace",
    label: "Marketplace",
    description:
      "Buy & sell products between students. Blocks /marketplace/* routes + hides nav link.",
    icon: "🛒",
  },
  {
    id: "services",
    label: "Services",
    description:
      "Book barbers, printers, tutors, etc. Blocks /services/* routes + hides nav link.",
    icon: "🛠",
  },
  {
    id: "housing",
    label: "Housing",
    description:
      "Accommodation bookings. Blocks /housing/* and /property/* routes.",
    icon: "🏠",
  },
  {
    id: "library",
    label: "Library",
    description:
      "Free study materials. Blocks /library/* routes + hides nav link.",
    icon: "📚",
  },
  {
    id: "signups",
    label: "New Signups",
    description:
      "Block new user signups. Useful during auth issues. Blocks /signup/* routes + hides Sign Up button.",
    icon: "✍️",
  },
  {
    id: "whatsapp_buttons",
    label: "WhatsApp Buttons",
    description:
      "Hide the floating WhatsApp button site-wide. Panic button if the WhatsApp link breaks.",
    icon: "💬",
  },
];

/**
 * Map a pathname to a feature ID that gates it.
 * Returns null if the route isn't gated by any feature.
 */
export function getFeatureForPath(pathname: string): keyof FeatureFlags | null {
  if (!pathname) return null;
  if (pathname.startsWith("/admin")) return null;

  if (pathname === "/marketplace" || pathname.startsWith("/marketplace/"))
    return "marketplace";
  if (pathname === "/services" || pathname.startsWith("/services/"))
    return "services";
  if (pathname === "/housing" || pathname.startsWith("/housing/"))
    return "housing";
  if (pathname.startsWith("/property/")) return "housing";
  if (pathname === "/library" || pathname.startsWith("/library/"))
    return "library";
  if (pathname === "/signup" || pathname.startsWith("/signup/"))
    return "signups";

  return null;
}

export function readFlagsFromSettings(settingsDoc: any): FeatureFlags {
  const f = settingsDoc?.features || {};
  return {
    marketplace: f.marketplace !== false,
    services: f.services !== false,
    housing: f.housing !== false,
    library: f.library !== false,
    signups: f.signups !== false,
    whatsapp_buttons: f.whatsapp_buttons !== false,
  };
}