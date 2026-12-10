// src/app/cost-of-living/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { getAllProperties } from "@/services/propertyService";
import { universities } from "@/data/universities";
import {
  CAMPUS_BASELINES,
  DEFAULT_BASELINE,
  computeScenarios,
  median,
  fmtK,
} from "@/lib/costOfLiving";
import {
  GraduationCap,
  ArrowRight,
  Wallet,
  Home,
  AlertCircle,
} from "lucide-react";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Cost of Living for Zambian Students | Peza ZM",
  description:
    "How much does it cost to live as a student in Zambia? Monthly breakdown of rent, food, transport, data, and utilities for UNZA, Mukuba, CBU and more.",
  alternates: { canonical: "https://pezazm.com/cost-of-living" },
  openGraph: {
    type: "website",
    title: "Cost of Living for Zambian Students | Peza ZM",
    description:
      "Real monthly budgets for Zambian university students — based on current Peza room listings.",
    url: "https://pezazm.com/cost-of-living",
  },
};

export default async function CostOfLivingPage() {
  // Fetch live rent data for all campuses
  let properties: Awaited<ReturnType<typeof getAllProperties>> = [];
  try {
    properties = await getAllProperties();
  } catch {
    properties = [];
  }

  const campuses = universities.filter((u) => u.isAvailable);

  // Compute totals per campus using live rent where possible
  const campusSummaries = campuses.map((u) => {
    const baseline =
      CAMPUS_BASELINES[u.id] ?? {
        ...DEFAULT_BASELINE,
        campusId: u.id,
        campusName: u.name,
      };

    const campusProps = properties.filter(
      (p) =>
        p.universityId === u.id &&
        !p.adminHidden &&
        p.isActive !== false
    );
    const prices = campusProps
      .map((p) => Number(p.price))
      .filter((n) => !isNaN(n) && n > 0);

    const liveMedian = median(prices);
    const rentPrivate = liveMedian ?? baseline.rentFallback.private;
    const rentShared = Math.round(rentPrivate * 0.6);

    const scenarios = computeScenarios(baseline, {
      rentShared,
      rentPrivate,
    });
    const standard = scenarios[3]; // Standard · Private
    const budget = scenarios[0]; // Budget · Shared

    return {
      id: u.id,
      name: u.name,
      shortName: baseline.campusName,
      budgetTotal: budget.breakdown.total,
      standardTotal: standard.breakdown.total,
      listingCount: prices.length,
      isLive: liveMedian !== null && prices.length >= 3,
    };
  });

  // JSON-LD FAQPage
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How much does it cost to live as a student in Zambia?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `Zambian university students typically spend between K1,500 and K2,500 per month depending on campus, room type, and lifestyle. This includes rent (K400–K800 for private rooms, less for shared), food (K400–K800), transport (K100–K200), data (K100), utilities (K80–K150), and personal spending (K100–K400).`,
        },
      },
      {
        "@type": "Question",
        name: "What is the cheapest way to live as a Zambian student?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Sharing a room and cooking your own food keeps monthly costs around K1,300–K1,600. A shared room typically costs 60% of a private room, and cooking saves K300–K500/month versus eating out. Booking through Peza also saves agent fees and prevents scams that cost students extra.",
        },
      },
      {
        "@type": "Question",
        name: "How much is rent near UNZA?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Private rooms near UNZA typically cost K600–K1,200 per month depending on distance from campus, amenities, and whether utilities are included. Shared rooms are cheaper, averaging K400–K700. Peza shows live prices from verified landlords near UNZA.",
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

      {/* Hero */}
      <section className="bg-[var(--nexora-navy)] text-white">
        <div className="container-wide py-12 sm:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 backdrop-blur">
              <Wallet size={28} />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              How much does it cost to live as a student in Zambia?
            </h1>
            <p className="mt-4 text-sm text-gray-300 sm:text-base">
              Real monthly budgets for UNZA, Mukuba, CBU, and other Zambian campuses —
              including rent (from live Peza listings), food, transport, data, and
              utilities.
            </p>
          </div>
        </div>
      </section>

      <div className="container-wide py-10">
        {/* Campus grid */}
        <div className="mb-4 flex items-center gap-2">
          <GraduationCap size={18} className="text-[var(--nexora-primary)]" />
          <h2 className="text-lg font-bold text-[var(--nexora-navy)]">
            Pick your campus
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {campusSummaries.map((c) => (
            <Link
              key={c.id}
              href={`/cost-of-living/${c.id}`}
              className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[var(--nexora-primary)]/50 hover:shadow-md"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-gray-900">
                  {c.shortName}
                </h3>
                <ArrowRight
                  size={16}
                  className="text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--nexora-primary)]"
                />
              </div>
              <p className="text-xs text-gray-500 mb-4">{c.name}</p>

              <div className="mb-3 flex items-baseline gap-1">
                <span className="text-2xl font-extrabold text-[var(--nexora-primary)]">
                  {fmtK(c.standardTotal)}
                </span>
                <span className="text-xs text-gray-500">/month (standard)</span>
              </div>

              <p className="text-[11px] text-gray-500">
                Cheapest:{" "}
                <span className="font-semibold text-gray-700">
                  {fmtK(c.budgetTotal)}/mo
                </span>
              </p>

              <p className="mt-2 text-[10px] text-gray-400">
                {c.isLive && c.listingCount > 0
                  ? `Rent based on ${c.listingCount} active Peza listing${
                      c.listingCount === 1 ? "" : "s"
                    }`
                  : "Rent estimate — no live listings yet"}
              </p>
            </Link>
          ))}
        </div>

        {/* FAQ section (GEO-optimized — answer-first paragraphs) */}
        <section className="mt-12">
          <h2 className="mb-6 text-xl font-bold text-[var(--nexora-navy)]">
            Common questions about student costs in Zambia
          </h2>

          <div className="space-y-6">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                How much does it cost to live as a student in Zambia?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Zambian university students typically spend between{" "}
                <strong>K1,500 and K2,500 per month</strong> depending on campus, room
                type, and lifestyle. This includes rent (K400–K800 for private rooms,
                less for shared), food (K400–K800), transport (K100–K200), data (K100),
                utilities (K80–K150), and personal spending (K100–K400).
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                What is the cheapest way to live as a Zambian student?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Sharing a room and cooking your own food keeps monthly costs around{" "}
                <strong>K1,300–K1,600</strong>. A shared room typically costs 60% of a
                private room, and cooking saves K300–K500/month versus eating out.
                Booking through Peza also saves agent fees and prevents scams that cost
                students extra.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                How much is rent near UNZA?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Private rooms near UNZA typically cost{" "}
                <strong>K600–K1,200 per month</strong> depending on distance from
                campus, amenities, and whether utilities are included. Shared rooms are
                cheaper, averaging K400–K700.{" "}
                <Link href="/housing/unza" className="text-[var(--nexora-primary)] underline">
                  See live UNZA room prices on Peza
                </Link>
                .
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Why is Peza's calculator more reliable than other estimates?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                Rent numbers come <strong>directly from current Peza listings</strong>,
                not from estimates or outdated blog posts. You see the median price of
                rooms verified and actively listed on Peza for that campus. Food,
                transport, and data are documented baselines — clearly labeled as
                estimates.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-4">
            <AlertCircle size={16} className="text-blue-600 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-900">
              <strong>How this works:</strong> Rent numbers are calculated from active
              Peza listings for each campus (updated hourly). Other costs are documented
              baselines representing typical Zambian student budgets. Actual spending
              varies by student.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="mt-12 rounded-2xl bg-gradient-to-r from-[var(--nexora-primary)] to-blue-600 p-8 text-center text-white shadow-md">
          <h2 className="text-xl font-bold">Ready to find your room?</h2>
          <p className="mt-2 text-sm text-white/90">
            Browse verified rooms near your campus — no hidden fees, no scams.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[var(--nexora-primary)] hover:bg-gray-100"
            >
              <Home size={16} /> Browse rooms
            </Link>
            <Link
              href="/library"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Save on books with Peza Library
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}