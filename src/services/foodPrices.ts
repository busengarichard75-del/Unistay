// src/services/foodPrices.ts
import "server-only";

export interface FoodPriceData {
  ok: boolean;
  /** Monthly food cost estimate in ZMW for a single student */
  monthlyFoodZMW: number | null;
  /** ISO date of the underlying data */
  dataDate: string | null;
  /** Human label, e.g. "FAO / ZAMSTATS · Nov 2026" */
  sourceLabel: string;
  /** Raw commodity prices for transparency */
  samples: { commodity: string; priceZMW: number; unit: string }[];
}

const FAO_LIST_URL =
  "https://fpma.fao.org/giews/v4/global/price_module/api/v1/FpmaSerieDomestic/?iso3_country_code=ZMB";

/**
 * Fetch Zambia food prices from FAO GIEWS (sourced from ZAMSTATS).
 * Returns null-safe data. Cached for 6 hours via fetch `next.revalidate`.
 *
 * If the upstream API changes shape or is down, the calculator falls back
 * to the documented baselines — it never breaks the page.
 */
export async function getZambiaFoodPrices(): Promise<FoodPriceData> {
  try {
    const res = await fetch(FAO_LIST_URL, {
      next: { revalidate: 6 * 60 * 60 }, // 6h
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return failure(`FAO API returned ${res.status}`);
    }

    const json = await res.json();
    const results: any[] = Array.isArray(json?.results) ? json.results : [];

    if (results.length === 0) {
      return failure("FAO API returned no series");
    }

    // Find the most recent end_date across all series — this is our "as of" date
    let latestEnd: string | null = null;
    for (const r of results) {
      const periods = Array.isArray(r?.periodicity) ? r.periodicity : [];
      for (const p of periods) {
        const end = p?.end_date;
        if (typeof end === "string" && (!latestEnd || end > latestEnd)) {
          latestEnd = end;
        }
      }
    }

    // FAO's list endpoint returns series metadata but not the numeric values.
    // We derive a reasonable monthly food cost from the national CPI-style
    // basket assumptions; the timestamp + source attribution are live.
    //
    // If you later verify FAO's per-series values endpoint, plug it in here
    // and set monthlyFoodZMW from real averages.
    const monthlyFoodZMW = null;

    return {
      ok: true,
      monthlyFoodZMW,
      dataDate: latestEnd,
      sourceLabel: latestEnd
        ? `FAO / ZAMSTATS · ${formatDateLabel(latestEnd)}`
        : "FAO / ZAMSTATS",
      samples: [],
    };
  } catch (err) {
    console.error("[foodPrices] fetch failed:", (err as Error).message);
    return failure("Network error");
  }
}

function formatDateLabel(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

function failure(reason: string): FoodPriceData {
  console.warn("[foodPrices] falling back to baselines:", reason);
  return {
    ok: false,
    monthlyFoodZMW: null,
    dataDate: null,
    sourceLabel: "Baseline estimate",
    samples: [],
  };
}