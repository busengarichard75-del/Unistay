// src/app/cost-of-living/[campus]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { getAllProperties } from "@/services/propertyService";
import { getZambiaFoodPrices } from "@/services/foodPrices";
import { universities } from "@/data/universities";
import {
  getBaselineForCampus,
  computeScenarios,
  computeZescoBill,
  median,
  fmtK,
  timeAgoShort,
} from "@/lib/costOfLiving";
import { IncomeBalancer } from "@/components/cost-of-living/IncomeBalancer";
import {
  ArrowLeft,
  Wallet,
  Home,
  Utensils,
  Bus,
  Smartphone,
  Lightbulb,
  BookOpen,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Database,
} from "lucide-react";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ campus: string }>;
}

export async function generateStaticParams() {
  return universities
    .filter((u) => u.isAvailable)
    .map((u) => ({ campus: u.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { campus } = await params;
  const uni = universities.find((u) => u.id === campus);
  if (!uni) return {};

  const baseline = getBaselineForCampus(campus);
  const title = `Cost of Living at ${baseline.campusName} | Peza ZM`;
  const description = `Live monthly budget for ${baseline.campusName} students — rent from current Peza listings, food prices from FAO/ZAMSTATS, ZESCO tariff, and an income balancer that tells you if you can afford it.`;

  return {
    title,
    description,
    alternates: { canonical: `https://pezazm.com/cost-of-living/${campus}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `https://pezazm.com/cost-of-living/${campus}`,
    },
  };
}

export default async function CampusCostPage({ params }: PageProps) {
  const { campus } = await params;
  const uni = universities.find((u) => u.id === campus);
  if (!uni || !uni.isAvailable) notFound();

  const baseline = getBaselineForCampus(campus);

  // Fetch live rent + live food in parallel
  const [properties, food] = await Promise.all([
    getAllProperties().catch(() => []),
    getZambiaFoodPrices().catch(() => ({
      ok: false,
      monthlyFoodZMW: null,
      dataDate: null,
      sourceLabel: "Baseline estimate",
      samples: [],
    })),
  ]);

  const campusProps = properties.filter(
    (p) =>
      p.universityId === campus &&
      !p.adminHidden &&
      p.isActive !== false
  );
  const prices = campusProps
    .map((p) => Number(p.price))
    .filter((n) => !isNaN(n) && n > 0);

  const liveMedian = median(prices);
  const rentPrivate = liveMedian ?? baseline.rentFallback.private;
  const rentShared = Math.round(rentPrivate * 0.6);
  const isRentLive = liveMedian !== null && prices.length >= 3;

  // Most recent listing update timestamp
  const latestRentUpdate = campusProps.reduce(
    (max, p) => Math.max(max, (p as any).updatedAt || (p as any).createdAt || 0),
    0
  );

  // ZESCO bill for the baseline kWh
  const zesco = computeZescoBill(baseline.estKwhPerMonth);

  const scenarios = computeScenarios(baseline, {
    rentShared,
    rentPrivate,
    foodOverride: food.monthlyFoodZMW,
  });
  const budget = scenarios[0];
  const standard = scenarios[3];

  // FAQ JSON-LD
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `How much does it cost to live at ${baseline.campusName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Students at ${baseline.campusName} typically spend ${fmtK(budget.breakdown.total)}–${fmtK(standard.breakdown.total)} per month. Rent is calculated from ${prices.length} active Peza listing${prices.length === 1 ? "" : "s"} near the campus. Utilities use the current ZESCO residential tariff (${zesco.tier}, K${zesco.total}/month for ~${baseline.estKwhPerMonth} kWh).`,
        },
      },
      {
        "@type": "Question",
        name: `How much is rent near ${baseline.campusName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Private rooms near ${baseline.campusName} cost around ${fmtK(rentPrivate)} per month${isRentLive ? ` (median of ${prices.length} active Peza listings, updated ${latestRentUpdate ? timeAgoShort(latestRentUpdate) : "recently"})` : " (estimated)"}. Shared rooms average ${fmtK(rentShared)} per month.`,
        },
      },
      {
        "@type": "Question",
        name: `Can I afford to live at ${baseline.campusName} on a tight budget?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `The cheapest viable month at ${baseline.campusName} is ${fmtK(budget.breakdown.total)} — shared room, budget food, minimal transport and social spending. Enter your income in the calculator above to see exactly how much you need.`,
        },
      },
    ],
  };

  return (
    <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <Navbar />

      <div className="container-wide py-8">
        <Link
          href="/cost-of-living"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-navy)]"
        >
          <ArrowLeft size={16} /> All campuses
        </Link>

        {/* Hero */}
        <div className="rounded-3xl bg-[var(--nexora-navy)] p-8 text-white shadow-xl sm:p-12">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 backdrop-blur">
              <Wallet size={24} />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Cost of Living at {baseline.campusName}
            </h1>
            <p className="mt-3 text-sm text-gray-300">
              Students at {baseline.campusName} typically spend{" "}
              <strong className="text-white">{fmtK(budget.breakdown.total)}</strong> to{" "}
              <strong className="text-white">{fmtK(standard.breakdown.total)}</strong> per
              month.
            </p>

            {/* Live data strip */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
                <Database size={10} />
                {isRentLive
                  ? `Rent: ${prices.length} live listing${prices.length === 1 ? "" : "s"}${latestRentUpdate ? ` · updated ${timeAgoShort(latestRentUpdate)}` : ""}`
                  : "Rent: estimated (not enough listings)"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-1 text-blue-200">
                <RefreshCw size={10} />
                Food: {food.sourceLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-200">
                <Lightbulb size={10} />
                Utilities: {zesco.tier}
              </span>
            </div>
          </div>
        </div>

        {/* Income balancer */}
        <section className="mt-6">
          <IncomeBalancer budgetScenario={budget} standardScenario={standard} />
        </section>

        {/* 2×2 scenario grid */}
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-bold text-[var(--nexora-navy)]">
            Pick your lifestyle
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {scenarios.map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
                  {s.label}
                </p>
                <p className="mt-1 text-xs text-gray-500">{s.description}</p>
                <p className="mt-3 text-3xl font-extrabold text-gray-900">
                  {fmtK(s.breakdown.total)}
                  <span className="text-sm font-normal text-gray-500">/mo</span>
                </p>

                <div className="mt-4 space-y-2 border-t border-gray-100 pt-4">
                  <CostRow icon={<Home size={14} />} label="Rent" value={s.breakdown.rent} />
                  <CostRow icon={<Utensils size={14} />} label="Food" value={s.breakdown.food} />
                  <CostRow icon={<Bus size={14} />} label="Transport" value={s.breakdown.transport} />
                  <CostRow icon={<Smartphone size={14} />} label="Data" value={s.breakdown.data} />
                  <CostRow icon={<Lightbulb size={14} />} label={`Electricity (${zesco.tier})`} value={s.breakdown.utilities} />
                  <CostRow icon={<BookOpen size={14} />} label="Books" value={s.breakdown.books} />
                  <CostRow icon={<Sparkles size={14} />} label="Social" value={s.breakdown.social} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Data sources — transparency block */}
        <section className="mt-8">
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="text-blue-600 mt-0.5 shrink-0" />
              <div className="text-xs text-blue-900 leading-relaxed space-y-1.5">
                <p>
                  <strong>Rent:</strong>{" "}
                  {isRentLive
                    ? `Median of ${prices.length} active Peza listings near ${baseline.campusName}. Outliers outside K200–K2,500 removed. Updated ${latestRentUpdate ? timeAgoShort(latestRentUpdate) : "recently"}.`
                    : `Not enough active listings yet — using a conservative baseline. This page will upgrade to live rent as soon as more rooms are listed.`}
                </p>
                <p>
                  <strong>Food:</strong> National food price series from{" "}
                  <a
                    href="https://fpma.fao.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold"
                  >
                    FAO GIEWS
                  </a>{" "}
                  (sourced from ZAMSTATS). Latest data:{" "}
                  <strong>{food.dataDate ?? "baseline"}</strong>.
                </p>
                <p>
                  <strong>Electricity:</strong> ZESCO residential tariff (effective 1 Nov 2025 – 31 Oct 2027), tiered at{" "}
                  <strong>K{zesco.total}/month</strong> for ~{baseline.estKwhPerMonth} kWh.{" "}
                  <a
                    href="https://www.zesco.co.zm/tariff"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold"
                  >
                    Verify current rates →
                  </a>
                </p>
                <p>
                  <strong>Transport, data, books, social:</strong> Documented baselines
                  representing typical Zambian student spending. Actual costs vary.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-12">
          <h2 className="mb-6 text-xl font-bold text-[var(--nexora-navy)]">
            Common questions
          </h2>

          <div className="space-y-6">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                How much does it cost to live at {baseline.campusName}?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Students at {baseline.campusName} typically spend{" "}
                <strong>
                  {fmtK(budget.breakdown.total)}–{fmtK(standard.breakdown.total)} per
                  month
                </strong>
                . Budget option ({fmtK(budget.breakdown.total)}) includes shared rent at{" "}
                {fmtK(rentShared)}, budget food, and minimal spending. Standard option (
                {fmtK(standard.breakdown.total)}) includes a private room at{" "}
                {fmtK(rentPrivate)}, normal food, and moderate spending.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Can I afford to live at {baseline.campusName} on a tight budget?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                The cheapest viable month is{" "}
                <strong>{fmtK(budget.breakdown.total)}</strong> — shared room, cooking
                your own food, minimal transport and social spending. Use the income
                balancer above: enter your monthly income and it shows exactly how much
                you'd have left, or how much you'd be short.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                How is the rent number calculated?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Rent is the <strong>median</strong> of all active Peza listings near{" "}
                {baseline.campusName}
                {isRentLive
                  ? ` (currently ${prices.length} listings, updated ${latestRentUpdate ? timeAgoShort(latestRentUpdate) : "recently"})`
                  : ""}
                . Listings priced below K200 or above K2,500 are excluded to remove
                outliers that don't reflect typical student housing. Shared room rent is
                estimated at 60% of private room rent.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mt-12 rounded-2xl bg-gradient-to-r from-[var(--nexora-primary)] to-blue-600 p-8 text-center text-white shadow-md">
          <h2 className="text-lg font-bold">
            Find a verified room near {baseline.campusName}
          </h2>
          <p className="mt-1 text-sm text-white/90">
            Real prices, verified landlords, no scams.
          </p>
          <div className="mt-4 flex flex-col items-center justify-center gap-2 sm:flex-row">
            <Link
              href={`/housing/${campus}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[var(--nexora-primary)] hover:bg-gray-100"
            >
              <Home size={16} /> Browse {baseline.campusName} rooms
            </Link>
            <Link
              href="/cost-of-living"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Other campuses
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}

function CostRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="flex items-center gap-1.5 text-gray-600">
        <span className="text-gray-400">{icon}</span>
        {label}
      </span>
      <span className="font-semibold text-gray-800">{fmtK(value)}</span>
    </div>
  );
}