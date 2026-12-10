// src/lib/costOfLiving.ts
//
// Rent = live from Peza listings (Firestore)
// Food = live from FAO/ZAMSTATS API (see services/foodPrices.ts)
// Utilities = ZESCO residential tariff (R1–R4 published rates)
// Transport, data, books = documented baselines (admin-editable)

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
  /** Monthly food spend, ZMW. Overridden by FAO live data when available. */
  food: { budget: number; standard: number };
  transport: number;
  data: number;
  /** Monthly kWh used. Multiplied by the ZESCO tier rate to get the cost. */
  estKwhPerMonth: number;
  books: number;
  social: { budget: number; standard: number };
  rentFallback: { shared: number; private: number };
}

// ═══════════════════════════════════════════════════════════
// ZESCO residential tariffs — effective 1 Nov 2025 to 31 Oct 2027
// Source: zesco.co.zm/tariff
// ═══════════════════════════════════════════════════════════
export const ZESCO_RESIDENTIAL_TIERS = [
  { label: "R1 (0–100 kWh)", maxKwh: 100, ratePerKwh: 0.35 },
  { label: "R2 (100–200 kWh)", maxKwh: 200, ratePerKwh: 1.00 },
  { label: "R3 (200–400 kWh)", maxKwh: 400, ratePerKwh: 2.42 },
  { label: "R4 (400+ kWh)", maxKwh: Infinity, ratePerKwh: 3.45 },
] as const;

/** Compute the monthly electricity bill for a given kWh usage (tiered). */
export function computeZescoBill(kwh: number): {
  total: number;
  tier: string;
  breakdown: { tier: string; kwh: number; cost: number }[];
} {
  let remaining = Math.max(0, kwh);
  let prevMax = 0;
  let total = 0;
  const breakdown: { tier: string; kwh: number; cost: number }[] = [];
  let appliedTier = "R1 (0–100 kWh)";

  for (const tier of ZESCO_RESIDENTIAL_TIERS) {
    if (remaining <= 0) break;
    const bandWidth = tier.maxKwh - prevMax;
    const used = Math.min(remaining, bandWidth);
    const cost = used * tier.ratePerKwh;
    if (used > 0) {
      breakdown.push({ tier: tier.label, kwh: used, cost: Math.round(cost) });
      appliedTier = tier.label;
    }
    total += cost;
    remaining -= used;
    prevMax = tier.maxKwh;
  }

  return { total: Math.round(total), tier: appliedTier, breakdown };
}

// ═══════════════════════════════════════════════════════════
// ⚠️ ADMIN EDIT ZONE — update these to match reality
// ═══════════════════════════════════════════════════════════
export const CAMPUS_BASELINES: Record<string, CampusBaseline> = {
  unza: {
    campusId: "unza",
    campusName: "UNZA",
    food: { budget: 500, standard: 800 },
    transport: 150,
    data: 100,
    estKwhPerMonth: 120,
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
    estKwhPerMonth: 100,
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
    estKwhPerMonth: 110,
    books: 100,
    social: { budget: 120, standard: 350 },
    rentFallback: { shared: 400, private: 700 },
  },
};

export const DEFAULT_BASELINE: CampusBaseline = {
  campusId: "default",
  campusName: "Zambia",
  food: { budget: 450, standard: 750 },
  transport: 120,
  data: 100,
  estKwhPerMonth: 110,
  books: 100,
  social: { budget: 120, standard: 350 },
  rentFallback: { shared: 400, private: 700 },
};

export function getBaselineForCampus(campusId: string): CampusBaseline {
  return (
    CAMPUS_BASELINES[campusId] ?? {
      ...DEFAULT_BASELINE,
      campusId,
      campusName: campusId.toUpperCase(),
    }
  );
}

// ═══════════════════════════════════════════════════════════
// Compute all 4 scenarios
// ═══════════════════════════════════════════════════════════
export interface ScenarioInputs {
  rentShared: number;
  rentPrivate: number;
  /** Optional override — live FAO food price for this campus */
  foodOverride?: number | null;
}

export function computeScenarios(
  baseline: CampusBaseline,
  inputs: ScenarioInputs
): CostScenario[] {
  const energyBill = computeZescoBill(baseline.estKwhPerMonth).total;
  const foodBudget = inputs.foodOverride ?? baseline.food.budget;
  const foodStandard = inputs.foodOverride
    ? Math.round(inputs.foodOverride * 1.4)
    : baseline.food.standard;

  const build = (
    label: string,
    description: string,
    rent: number,
    food: number,
    social: number
  ): CostScenario => {
    const total =
      rent +
      food +
      baseline.transport +
      baseline.data +
      energyBill +
      baseline.books +
      social;
    return {
      label,
      description,
      breakdown: {
        rent,
        food,
        transport: baseline.transport,
        data: baseline.data,
        utilities: energyBill,
        books: baseline.books,
        social,
        total,
      },
    };
  };

  return [
    build("Budget · Shared", "Cheapest viable option", inputs.rentShared, foodBudget, baseline.social.budget),
    build("Budget · Private", "Own room, tight budget", inputs.rentPrivate, foodBudget, baseline.social.budget),
    build("Standard · Shared", "Shared room, normal lifestyle", inputs.rentShared, foodStandard, baseline.social.standard),
    build("Standard · Private", "Own room, normal lifestyle", inputs.rentPrivate, foodStandard, baseline.social.standard),
  ];
}

// ═══════════════════════════════════════════════════════════
// Income balancing
// ═══════════════════════════════════════════════════════════
export interface BalanceResult {
  income: number;
  essentials: number; // rent + transport + data + utilities + books + food_budget
  standardTotal: number;
  leftover: number;
  status: "deficit" | "tight" | "comfortable";
  message: string;
  gap: number; // absolute surplus/deficit
  canDowngradeToShared: number; // savings if switching to shared
}

export function balanceIncome(
  income: number,
  budgetScenario: CostScenario,
  standardScenario: CostScenario
): BalanceResult {
  const essentials = budgetScenario.breakdown.total;
  const standardTotal = standardScenario.breakdown.total;
  const leftover = income - essentials;
  const canDowngradeToShared =
    standardScenario.breakdown.rent - budgetScenario.breakdown.rent;

  if (income < essentials) {
    return {
      income,
      essentials,
      standardTotal,
      leftover,
      status: "deficit",
      message: `You're K${Math.abs(leftover).toLocaleString()} short of the cheapest viable month. Consider a shared room or apply for support.`,
      gap: leftover,
      canDowngradeToShared,
    };
  }

  if (income < standardTotal) {
    return {
      income,
      essentials,
      standardTotal,
      leftover,
      status: "tight",
      message: `Doable, but tight. After essentials you have K${leftover.toLocaleString()} left for social and emergencies.`,
      gap: income - standardTotal,
      canDowngradeToShared,
    };
  }

  return {
    income,
    essentials,
    standardTotal,
    leftover,
    status: "comfortable",
    message: `Comfortable. You'll have K${(income - standardTotal).toLocaleString()} left after the standard lifestyle.`,
    gap: income - standardTotal,
    canDowngradeToShared,
  };
}

// ─── Median with outlier trimming ───────────────────────────
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  // Trim listings outside the realistic student-housing band
  const filtered = values.filter((v) => v >= 200 && v <= 2500);
  const pool = filtered.length >= 3 ? filtered : values;
  const sorted = [...pool].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

export function fmtK(n: number): string {
  return `K${n.toLocaleString()}`;
}

export function timeAgoShort(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}