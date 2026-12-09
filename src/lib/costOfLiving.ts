// src/lib/costOfLiving.ts
//
// ⚠️ ADMIN: Update the numbers below to match current Zambian costs.
// Rent numbers here are FALLBACKS only — used when a campus has < 3 listings.
// Live rent is calculated from actual Peza listings in the page.

export interface CostBreakdown {
  rent: number;
  food: number;
  transport: number;
  data: number;
  utilities: number;
  books: number;
  social: number;
  total: number;
}

export interface CostScenario {
  label: string;
  description: string;
  breakdown: CostBreakdown;
}

export interface CampusBaseline {
  campusId: string;
  campusName: string;
  food: { budget: number; standard: number };
  transport: number;
  data: number;
  utilities: number;
  books: number;
  social: { budget: number; standard: number };
  rentFallback: { shared: number; private: number };
}

// ═══════════════════════════════════════════════════════════
// ⚠️ ADMIN EDIT ZONE — update these numbers to match reality
// All amounts in Zambian Kwacha (ZMW), per month
// ═══════════════════════════════════════════════════════════
export const CAMPUS_BASELINES: Record<string, CampusBaseline> = {
  unza: {
    campusId: "unza",
    campusName: "UNZA",
    food: { budget: 500, standard: 800 },
    transport: 150,
    data: 100,
    utilities: 100,
    books: 100,
    social: { budget: 150, standard: 400 },
    rentFallback: { shared: 450, private: 800 },
  },
  mukuba: {
    campusId: "mukuba",
    campusName: "Mukuba University",
    food: { budget: 400, standard: 700 },
    transport: 100,
    data: 100,
    utilities: 80,
    books: 100,
    social: { budget: 100, standard: 300 },
    rentFallback: { shared: 350, private: 600 },
  },
  cbu: {
    campusId: "cbu",
    campusName: "CBU",
    food: { budget: 450, standard: 750 },
    transport: 120,
    data: 100,
    utilities: 90,
    books: 100,
    social: { budget: 120, standard: 350 },
    rentFallback: { shared: 400, private: 700 },
  },
  // Add more campuses here as Peza expands
};

// Default for any campus not listed above
export const DEFAULT_BASELINE: CampusBaseline = {
  campusId: "default",
  campusName: "Zambia",
  food: { budget: 450, standard: 750 },
  transport: 120,
  data: 100,
  utilities: 90,
  books: 100,
  social: { budget: 120, standard: 350 },
  rentFallback: { shared: 400, private: 700 },
};

export function getBaselineForCampus(campusId: string): CampusBaseline {
  return CAMPUS_BASELINES[campusId] ?? { ...DEFAULT_BASELINE, campusId, campusName: campusId.toUpperCase() };
}

// ═══════════════════════════════════════════════════════════
// Compute all 4 scenarios given rent (live or fallback)
// ═══════════════════════════════════════════════════════════
export function computeScenarios(
  baseline: CampusBaseline,
  rentShared: number,
  rentPrivate: number
): CostScenario[] {
  const build = (
    label: string,
    description: string,
    rent: number,
    food: number,
    social: number
  ): CostScenario => {
    const total =
      rent + food + baseline.transport + baseline.data + baseline.utilities + baseline.books + social;
    return {
      label,
      description,
      breakdown: {
        rent,
        food,
        transport: baseline.transport,
        data: baseline.data,
        utilities: baseline.utilities,
        books: baseline.books,
        social,
        total,
      },
    };
  };

  return [
    build("Budget · Shared", "Cheapest viable option", rentShared, baseline.food.budget, baseline.social.budget),
    build("Budget · Private", "Own room, tight budget", rentPrivate, baseline.food.budget, baseline.social.budget),
    build("Standard · Shared", "Shared room, normal lifestyle", rentShared, baseline.food.standard, baseline.social.standard),
    build("Standard · Private", "Own room, normal lifestyle", rentPrivate, baseline.food.standard, baseline.social.standard),
  ];
}

// Median helper for live rent calculation
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

// Format ZMW currency
export function fmtK(n: number): string {
  return `K${n.toLocaleString()}`;
}