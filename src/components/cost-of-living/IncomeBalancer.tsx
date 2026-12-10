// src/components/cost-of-living/IncomeBalancer.tsx
"use client";

import { useState, useMemo } from "react";
import {
  Wallet,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Info,
} from "lucide-react";
import type { CostScenario } from "@/lib/costOfLiving";
import { balanceIncome, fmtK } from "@/lib/costOfLiving";

interface IncomeBalancerProps {
  budgetScenario: CostScenario;
  standardScenario: CostScenario;
}

const QUICK_AMOUNTS = [800, 1200, 1600, 2000, 2500, 3500];

export function IncomeBalancer({
  budgetScenario,
  standardScenario,
}: IncomeBalancerProps) {
  const [incomeStr, setIncomeStr] = useState("");
  const income = Number(incomeStr) || 0;

  const result = useMemo(
    () => balanceIncome(income, budgetScenario, standardScenario),
    [income, budgetScenario, standardScenario]
  );

  const showResult = income > 0;

  const statusStyles = {
    deficit: {
      bg: "bg-red-50",
      border: "border-red-200",
      text: "text-red-900",
      subtext: "text-red-700",
      Icon: AlertTriangle,
      iconColor: "text-red-500",
      barColor: "bg-red-500",
    },
    tight: {
      bg: "bg-amber-50",
      border: "border-amber-200",
      text: "text-amber-900",
      subtext: "text-amber-700",
      Icon: TrendingDown,
      iconColor: "text-amber-500",
      barColor: "bg-amber-500",
    },
    comfortable: {
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      text: "text-emerald-900",
      subtext: "text-emerald-700",
      Icon: CheckCircle,
      iconColor: "text-emerald-500",
      barColor: "bg-emerald-500",
    },
  } as const;

  const style = statusStyles[result.status];
  const StatusIcon = style.Icon;

  // Bar percentages — capped so segments always sum correctly
  const maxBar = Math.max(income, result.standardTotal, 1);
  const rentPct = (standardScenario.breakdown.rent / maxBar) * 100;
  const foodPct = (standardScenario.breakdown.food / maxBar) * 100;
  const otherPct =
    ((standardScenario.breakdown.transport +
      standardScenario.breakdown.data +
      standardScenario.breakdown.utilities +
      standardScenario.breakdown.books +
      standardScenario.breakdown.social) /
      maxBar) *
    100;
  const fillPct = Math.min(100, (result.standardTotal / maxBar) * 100);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--nexora-primary)]/10 text-[var(--nexora-primary)]">
          <Wallet size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-gray-900">
            Can you afford it?
          </h2>
          <p className="text-[11px] text-gray-500">
            Enter your monthly income and we'll balance the budget for you.
          </p>
        </div>
      </div>

      {/* Input */}
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Monthly income (K)
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-400">
            K
          </span>
          <input
            type="number"
            inputMode="numeric"
            value={incomeStr}
            onChange={(e) => setIncomeStr(e.target.value)}
            placeholder="e.g. 1500"
            min={0}
            className="w-full rounded-xl border-2 border-gray-200 bg-white py-3 pl-8 pr-4 text-base font-semibold text-gray-900 outline-none transition-all focus:border-[var(--nexora-primary)] focus:ring-2 focus:ring-[var(--nexora-primary)]/15"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setIncomeStr(String(amt))}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                income === amt
                  ? "border-[var(--nexora-primary)] bg-[var(--nexora-primary)]/10 text-[var(--nexora-primary)]"
                  : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {fmtK(amt)}
            </button>
          ))}
        </div>
      </div>

      {/* Result */}
      {showResult && (
        <div
          className={`mt-4 rounded-xl border p-4 ${style.bg} ${style.border}`}
        >
          <div className="flex items-start gap-2.5">
            <StatusIcon size={18} className={`${style.iconColor} mt-0.5 shrink-0`} />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${style.text}`}>
                {result.status === "deficit"
                  ? "Short of essentials"
                  : result.status === "tight"
                  ? "Tight but doable"
                  : "Comfortable"}
              </p>
              <p className={`mt-1 text-xs leading-relaxed ${style.subtext}`}>
                {result.message}
              </p>

              {/* Mini breakdown */}
              <div className="mt-3 space-y-1.5 border-t border-black/5 pt-3 text-[11px]">
                <div className="flex justify-between">
                  <span className={style.subtext}>Essentials (budget lifestyle)</span>
                  <span className={`font-bold ${style.text}`}>
                    {fmtK(result.essentials)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={style.subtext}>Standard lifestyle</span>
                  <span className={`font-bold ${style.text}`}>
                    {fmtK(result.standardTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={style.subtext}>Your income</span>
                  <span className={`font-bold ${style.text}`}>
                    {fmtK(result.income)}
                  </span>
                </div>
              </div>

              {/* Suggestion when deficit */}
              {result.status === "deficit" && result.canDowngradeToShared > 0 && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-white/60 p-2 text-[11px] text-gray-700">
                  <Info size={12} className="mt-0.5 shrink-0" />
                  <span>
                    Switching to a <strong>shared room</strong> saves{" "}
                    {fmtK(result.canDowngradeToShared)}/month.
                  </span>
                </div>
              )}

              {/* Suggestion when comfortable */}
              {result.status === "comfortable" && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-white/60 p-2 text-[11px] text-gray-700">
                  <TrendingUp size={12} className="mt-0.5 shrink-0" />
                  <span>
                    Consider putting {fmtK(Math.round(result.gap * 0.3))}/month
                    aside for savings or emergencies.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Visual budget bar */}
      {showResult && (
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[10px] text-gray-500">
            <span>Where your income goes (standard lifestyle)</span>
            <span>{Math.round(fillPct)}%</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full bg-blue-500"
              style={{ width: `${rentPct}%` }}
              title={`Rent: ${fmtK(standardScenario.breakdown.rent)}`}
            />
            <div
              className="h-full bg-amber-500"
              style={{ width: `${foodPct}%` }}
              title={`Food: ${fmtK(standardScenario.breakdown.food)}`}
            />
            <div
              className="h-full bg-purple-500"
              style={{ width: `${otherPct}%` }}
              title="Transport, data, utilities, books, social"
            />
            {fillPct < 100 && (
              <div
                className="h-full bg-gray-200"
                style={{ width: `${100 - fillPct}%` }}
                title="Leftover"
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-gray-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Rent
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Food
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-purple-500" /> Other
            </span>
            {fillPct < 100 && (
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-gray-300" /> Leftover
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}