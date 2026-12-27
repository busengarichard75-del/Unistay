// src/components/shared/StarRating.tsx
"use client";

import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  size?: "xs" | "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 12,
  sm: 14,
  md: 18,
  lg: 24,
} as const;

export function StarRating({
  value,
  onChange,
  size = "sm",
  showValue = false,
  className = "",
}: StarRatingProps) {
  const interactive = typeof onChange === "function";
  const iconSize = SIZE_MAP[size];
  const stars = [1, 2, 3, 4, 5];

  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {stars.map((n) => {
        const filled = n <= Math.round(value);
        if (interactive) {
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className="transition-transform hover:scale-110 active:scale-95"
              aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
            >
              <Star
                size={iconSize}
                className={
                  filled
                    ? "fill-amber-400 text-amber-400"
                    : "fill-gray-200 text-gray-200 hover:fill-amber-200 hover:text-amber-200"
                }
              />
            </button>
          );
        }
        return (
          <Star
            key={n}
            size={iconSize}
            className={
              filled
                ? "fill-amber-400 text-amber-400"
                : "fill-gray-200 text-gray-200"
            }
          />
        );
      })}
      {showValue && value > 0 && (
        <span
          className={`ml-1 font-semibold text-gray-700 ${
            size === "lg" ? "text-base" : "text-xs"
          }`}
        >
          {value.toFixed(1)}
        </span>
      )}
    </span>
  );
}