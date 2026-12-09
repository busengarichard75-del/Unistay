// src/app/cost-of-living/[campus]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { getAllProperties } from "@/services/propertyService";
import { universities } from "@/data/universities";
import {
  getBaselineForCampus,
  computeScenarios,
  median,
  fmtK,
} from "@/lib/costOfLiving";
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
} from "lucide-react";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ campus: string }>;
}

export async function generateStaticParams() {
  return universities.filter((u) => u.isAvailable).map((u) => ({ campus: u.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { campus } = await params;
  const uni = universities.find((u) => u.id === campus);
  if (!uni) return {};

  const baseline = getBaselineForCampus(campus);
  const title = `Cost of Living at ${baseline.campusName} | Peza ZM`;
  const description = `Monthly budget for ${baseline.campusName} students — rent, food, transport, data, and utilities. Real estimates for Zambian students.`;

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

  // Fetch live rent
  let properties: Awaited<ReturnType<typeof getAllProperties>> = [];
  try {
    properties = await getAllProperties();
  } catch {
    properties = [];
  }

  const campusProps = properties.filter(
    (p) => p.universityId === campus && !p.adminHidden && p.isActive !== false
  );
  const prices = campusProps
    .map((p) => Number(p.price))
    .filter((n) => !isNaN(n) && n > 0);

  const liveMedian = median(prices);
  const rentPrivate = liveMedian ?? baseline.rentFallback.private;
  const rentShared = Math.round(rentPrivate * 0.6);
  const isLive = liveMedian !== null;

  const scenarios = computeScenarios(baseline, rentShared, rentPrivate);
  const budget = scenarios[0];
  const standard = scenarios[3];

  // JSON-LD FAQPage
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `How much does it cost to live at ${baseline.campusName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Students at ${baseline.campusName} typically spend ${fmtK(budget.breakdown.total)}–${fmtK(standard.breakdown.total)} per month. Budget option (${fmtK(budget.breakdown.total)}) includes shared rent at ${fmtK(rentShared)}, budget food, and minimal personal spending. Standard option (${fmtK(standard.breakdown.total)}) includes a private room at ${fmtK(rentPrivate)}, normal food, and moderate spending.`,
        },
      },
      {
        "@type": "Question",
        name: `How much is rent near ${baseline.campusName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Private rooms near ${baseline.campusName} cost around ${fmtK(rentPrivate)} per month${isLive ? ` (median of ${prices.length} active Peza listings)` : " (estimated)"}. Shared rooms average ${fmtK(rentShared)} per month.`,
        },
      },
      {
        "@type": "Question",
        name: `What is the cheapest way to live at ${baseline.campusName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `The cheapest viable option at ${baseline.campusName} is ${fmtK(budget.breakdown.total)}/month — a shared room, cooking your own food, minimal transport, and limited social spending.`,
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
              <strong className="text-white">{fmtK(standard.breakdown.total)}</strong> per month.
            </p>
          </div>
        </div>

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
                  <CostRow icon={<Lightbulb size={14} />} label="Utilities" value={s.breakdown.utilities} />
                  <CostRow icon={<BookOpen size={14} />} label="Books" value={s.breakdown.books} />
                  <CostRow icon={<Sparkles size={14} />} label="Social" value={s.breakdown.social} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Rent source */}
        <section className="mt-8">
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="text-blue-600 mt-0.5 shrink-0" />
              <div className="text-xs text-blue-900 leading-relaxed">
                <p>
                  <strong>How rent is calculated:</strong>{" "}
                  {isLive
                    ? `K${rentPrivate} is the median price across ${prices.length} active Peza listing${prices.length === 1 ? "" : "s"} near ${baseline.campusName}. Shared room price is estimated at 60% of private.`
                    : `Not enough live listings yet — using a conservative baseline estimate.`}
                </p>
                <p className="mt-1.5">
                  Food, transport, data, utilities, books, and social are documented estimates
                  representing typical {baseline.campusName} student spending. Actual costs vary.
                </p>
                <Link
                  href={`/housing/${campus}`}
                  className="mt-2 inline-block font-semibold text-blue-700 underline"
                >
                  See all {prices.length} live {baseline.campusName} rooms →
                </Link>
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
                <strong>{fmtK(budget.breakdown.total)}–{fmtK(standard.breakdown.total)} per month</strong>.
                Budget option ({fmtK(budget.breakdown.total)}) includes shared rent at {fmtK(rentShared)},
                budget food, and minimal spending. Standard option ({fmtK(standard.breakdown.total)})
                includes a private room at {fmtK(rentPrivate)}, normal food, and moderate spending.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                How much is rent near {baseline.campusName}?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Private rooms near {baseline.campusName} cost around{" "}
                <strong>{fmtK(rentPrivate)} per month</strong>
                {isLive ? ` (median of ${prices.length} active Peza listings)` : " (estimated)"}.
                Shared rooms average {fmtK(rentShared)} per month.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                What is the cheapest way to live at {baseline.campusName}?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                The cheapest viable option is{" "}
                <strong>{fmtK(budget.breakdown.total)}/month</strong> — a shared room, cooking your
                own food, minimal transport, and limited social spending. Students who book through
                Peza also save on agent fees and avoid scams.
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