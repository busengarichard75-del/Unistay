// src/types/property.ts
export interface BedSpace {
  id: string;
  isAvailable: boolean;
  type?: "Top" | "Bottom";
}

export interface Room {
  id: string;
  name: string;              // e.g., "Room 1"
  bedCount: number;          // for UI convenience (not stored explicitly in Firestore – computed from bedSpaces.length)
  bedSpaces: BedSpace[];
}

export type PaymentPeriod = "monthly" | "termly" | "semester";
export type GenderPreference = "male" | "female" | "mixed";
export type DistanceBucket = "under5" | "5to15" | "15to30" | "over30";

export interface Amenities {
  electricity: boolean;
  water: boolean;
  security: boolean;
}

export type VerificationStatus = "pending" | "approved" | "rejected";

export interface Property {
  id: string;
  ownerId: string;
  universityId: string;
  title: string;
  price: number;
  paymentPeriod: PaymentPeriod;
  genderPreference: GenderPreference;
  distanceBucket: DistanceBucket;
  amenities: Amenities;
  location: string;
  imageUrl?: string;
  imageUrls?: string[];
  bedSpaces?: BedSpace[];
  rooms?: Room[];
  latitude?: number;
  longitude?: number;

  // Boost & Verification
  isBoosted?: boolean;
  boostedAt?: number;
  boostExpiry?: number;
  verificationStatus?: VerificationStatus;
  additionalAmenities?: string[];

  // Landlord Experience
  isActive?: boolean;        // default: true – if false, hidden from public (landlord-controlled)
  views?: number;            // view counter
  bookings?: number;         // confirmed bookings count

  // ⭐ Reviews & Ratings
  ratingsEnabled?: boolean;  // default: true – owner can toggle in dashboard
  ratingCount?: number;      // visible reviews count (int, default 0)
  ratingSum?: number;        // sum of visible star values (int, default 0)
                             // average = ratingSum / ratingCount (compute at display time)

  // ─── Admin moderation ────────────────────────────────────────
  adminHidden?: boolean;               // if true → hidden from public by admin
  adminHiddenReason?: string | null;   // e.g., "Spam", "Duplicate listing"
  adminHiddenAt?: number | null;
  adminHiddenBy?: string | null;       // admin email

  // ─── Boost refund tracking ───────────────────────────────────
  boostRefundedAt?: number | null;
  boostRefundedBy?: string | null;     // admin email

  // ─── Homepage featuring (admin-controlled) ───────────────────
  featuredOnHomepage?: boolean;        // if true → shown in homepage Featured Strip
  featuredAt?: number;                 // when admin featured it
  featuredBy?: string;                 // admin email

  // Timestamps
  createdAt?: number;        // When property was first added
  updatedAt?: number;        // When property was last updated
}