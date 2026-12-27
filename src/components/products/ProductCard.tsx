// src/components/products/ProductCard.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  MapPin,
  ShoppingBag,
  Zap,
  Flame,
  Heart,
  Camera,
  Package,
  Star,
} from "lucide-react";
import {
  Product,
  isProductBoosted,
  isProductDiscountActive,
  getProductDiscountedPrice,
  getQuantityLabel,
  getProductSellerName,
} from "@/types/product";
import { getUniversityShortLabel } from "@/lib/universityLabels";
import { timeAgo } from "@/lib/timeUtils";
import { optimizeCardImage, optimizeAvatar } from "@/lib/imageUrl";
import {
  isWishlisted,
  toggleWishlist,
  subscribeWishlist,
} from "@/lib/wishlist";

interface ProductCardProps {
  product: Product;
}

const NEW_THRESHOLD_MS = 48 * 60 * 60 * 1000;

// ─────────────────────────────────────────────────────────
// Small reusable heart button (safe inside a Link)
// ─────────────────────────────────────────────────────────
function WishlistHeart({ id }: { id: string }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(isWishlisted(id, "product"));
    const unsub = subscribeWishlist(() =>
      setSaved(isWishlisted(id, "product"))
    );
    return () => unsub();
  }, [id]);

  const handleToggle = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = toggleWishlist(id, "product");
    setSaved(next);
  };

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      onClick={handleToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleToggle(e);
      }}
      className="pointer-events-auto inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm transition-transform active:scale-90"
    >
      <Heart
        size={12}
        className={saved ? "text-red-500" : "text-gray-700"}
        fill={saved ? "currentColor" : "none"}
        aria-hidden="true"
      />
    </span>
  );
}

export function ProductCard({ product }: ProductCardProps) {
  const rawImage = product.imageUrls?.[0] || null;
  const primaryImage = rawImage ? optimizeCardImage(rawImage) : null;
  const optimizedSellerAvatar = product.sellerPhotoURL
    ? optimizeAvatar(product.sellerPhotoURL)
    : null;
  const photoCount = product.imageUrls?.length ?? 0;

  const isSold = product.status === "sold";
  const isBoosted = isProductBoosted(product);
  const hasDiscount = isProductDiscountActive(product);
  const discountedPrice = getProductDiscountedPrice(product);
  const isNew =
    !!product.createdAt && Date.now() - product.createdAt < NEW_THRESHOLD_MS;

  // ─── 📦 Quantity badge ───
  const qtyInfo = getQuantityLabel(product);
  const qtyToneClass = qtyInfo
    ? qtyInfo.tone === "green"
      ? "text-green-700 bg-green-50 border-green-100"
      : qtyInfo.tone === "amber"
      ? "text-amber-700 bg-amber-50 border-amber-100"
      : "text-red-700 bg-red-50 border-red-100"
    : "";

  // ─── 👤 Seller pill ───
  const sellerName = getProductSellerName(product);
  const sellerInitials = sellerName
    ? sellerName
        .split(" ")
        .map((n) => n[0])
        .filter(Boolean)
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "";
  const showSellerPill = !!sellerName;

  // ⭐ Ratings
  const ratingsEnabled = product.ratingsEnabled !== false;
  const ratingCount = product.ratingCount || 0;
  const ratingSum = product.ratingSum || 0;
  const showRating = ratingsEnabled && ratingCount > 0 && ratingSum > 0;
  const avgRating = showRating ? ratingSum / ratingCount : 0;

  return (
    <Link
      href={`/marketplace/${product.id}`}
      className={`group block overflow-hidden rounded-2xl bg-white shadow-sm transition-shadow hover:shadow-md ${
        isSold ? "opacity-60" : ""
      } ${isBoosted ? "ring-2 ring-amber-300" : ""}`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-gray-100">
        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-400">
            <ShoppingBag size={28} strokeWidth={1.5} />
          </div>
        )}

        {/* ❤️ Wishlist heart (top-left) */}
        <div className="absolute left-2 top-2">
          <WishlistHeart id={product.id} />
        </div>

        {/* Boost badge — icon only, stacked top-right */}
        {isBoosted && (
          <span
            className={`absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 text-white shadow-md ${
              hasDiscount ? "top-9" : "top-2"
            }`}
            title="Boosted"
          >
            <Zap size={12} fill="currentColor" />
          </span>
        )}

        {/* Discount badge */}
        {hasDiscount && !isSold && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-red-500 to-pink-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
            <Flame size={10} fill="currentColor" />
            {product.discountPercent}% OFF
          </span>
        )}

        {isSold && (
          <span className="absolute right-2 top-2 rounded-full bg-gray-900/70 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            Sold
          </span>
        )}

        {/* 👤 Small seller pill (bottom-left) */}
        {showSellerPill && (
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex max-w-[calc(100%-4rem)] items-center gap-1 rounded-full bg-black/55 py-0.5 pl-0.5 pr-2 text-[10px] font-medium text-white shadow-sm backdrop-blur-sm">
            <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-gray-700">
              {optimizedSellerAvatar ? (
                <Image
                  src={optimizedSellerAvatar}
                  alt=""
                  width={16}
                  height={16}
                  className="object-cover"
                />
              ) : (
                <span className="text-[8px] font-bold">{sellerInitials}</span>
              )}
            </span>
            <span className="truncate">{sellerName}</span>
          </span>
        )}

        {/* 📷 Photo count (bottom-right) */}
        {photoCount > 1 && (
          <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm backdrop-blur-sm">
            <Camera size={10} aria-hidden="true" />
            {photoCount}
          </span>
        )}
      </div>

      <div className="p-3">
        {/* Title row with NEW badge */}
        <div className="flex items-start gap-1.5">
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">
            {product.name}
          </h3>
          {isNew && (
            <span className="shrink-0 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
              New
            </span>
          )}
        </div>

        {/* ⭐ Rating badge — only when there are reviews */}
        {showRating && (
          <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-600">
            <Star size={11} className="fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{avgRating.toFixed(1)}</span>
            <span className="font-normal text-gray-400">
              ({ratingCount})
            </span>
          </p>
        )}

        {/* ─── 💰 PRICE ROW (premium style) ─── */}
        {hasDiscount && discountedPrice !== null ? (
          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
            <span className="text-[11px] font-bold text-red-600">K</span>
            <span className="text-lg font-extrabold leading-none text-red-600">
              {discountedPrice.toLocaleString()}
            </span>
            <span className="text-[11px] text-gray-400 line-through">
              K{product.price.toLocaleString()}
            </span>
          </div>
        ) : (
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-[11px] font-bold text-[var(--nexora-navy)]">
              K
            </span>
            <span className="text-lg font-extrabold leading-none text-[var(--nexora-navy)]">
              {product.price.toLocaleString()}
            </span>
          </div>
        )}

        {/* 📦 Quantity badge (only when set) */}
        {qtyInfo && (
          <span
            className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${qtyToneClass}`}
          >
            <Package size={9} aria-hidden="true" />
            {qtyInfo.label}
          </span>
        )}

        <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] text-gray-500">
          <MapPin size={10} className="shrink-0" />
          <span className="truncate">{product.location}</span>
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--nexora-primary)]">
          {getUniversityShortLabel(product.universityId)}
        </p>

        {/* Listed time */}
        {product.createdAt && (
          <p className="mt-1 text-[10px] text-gray-400">
            Listed {timeAgo(product.createdAt)}
          </p>
        )}
      </div>
    </Link>
  );
}