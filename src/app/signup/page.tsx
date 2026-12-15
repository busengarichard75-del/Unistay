// src/app/signup/page.tsx
import Link from "next/link";
import type { ReactNode } from "react";
import {
  GraduationCap,
  Store,
  Home,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { PageTransition } from "@/components/PageTransition";

interface RoleCardProps {
  href: string;
  icon: ReactNode;
  title: string;
  description: string;
  badge?: string;
  gradient: string;
  borderColor: string;
  hoverBorder: string;
}

function RoleCard({
  href,
  icon,
  title,
  description,
  badge,
  gradient,
  borderColor,
  hoverBorder,
}: RoleCardProps) {
  return (
    <Link
      href={href}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-3xl border-2 ${borderColor} bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 ${hoverBorder} hover:shadow-xl active:scale-[0.99] sm:gap-5 sm:p-6`}
    >
      <div
        className={`pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-gradient-to-br ${gradient} opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-40`}
      />

      <div
        className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg ring-4 ring-white transition-transform duration-300 group-hover:scale-110 sm:h-[72px] sm:w-[72px]`}
      >
        {icon}
      </div>

      <div className="relative min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold text-[var(--nexora-navy)] sm:text-lg">
            {title}
          </h2>
          {badge && (
            <span
              className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r ${gradient} px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm`}
            >
              <Sparkles size={9} />
              {badge}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-gray-600 sm:text-sm">
          {description}
        </p>
      </div>

      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-400 transition-all duration-300 group-hover:bg-[var(--nexora-primary)] group-hover:text-white sm:h-11 sm:w-11">
        <ArrowRight
          size={18}
          className="transition-transform duration-300 group-hover:translate-x-0.5"
        />
      </div>
    </Link>
  );
}

export default function SignupGatewayPage() {
  return (
    <PageTransition>
      <main className="relative min-h-screen overflow-hidden bg-[var(--nexora-surface)] px-4 py-12 sm:py-16">
        {/* Decorative background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 -top-32 h-64 w-64 rounded-full bg-blue-400/25 blur-3xl" />
          <div className="absolute -right-32 top-1/3 h-72 w-72 rounded-full bg-purple-400/25 blur-3xl" />
          <div className="absolute -bottom-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "radial-gradient(circle, #1e293b 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
        </div>

        <div className="relative mx-auto w-full max-w-2xl">
          {/* Brand pill */}
          <div className="mb-6 flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/80 px-4 py-1.5 shadow-sm backdrop-blur">
              <Sparkles size={13} className="text-[var(--nexora-primary)]" />
              <span className="text-[11px] font-bold tracking-widest text-[var(--nexora-navy)]">
                pezazm
              </span>
            </div>
          </div>

          {/* Hero */}
          <div className="mb-8 text-center sm:mb-10">
            <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-[var(--nexora-navy)] sm:text-5xl">
              Where campus life
              <br />
              <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-emerald-500 bg-clip-text text-transparent">
                comes together.
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-gray-600 sm:mt-4 sm:text-base">
              Choose how you want to join — everything on pezazm is free to start.
            </p>
          </div>

          {/* Role cards */}
          <div className="space-y-4">
            <RoleCard
              href="/signup/account"
              icon={<GraduationCap size={28} />}
              title="I'm a Student"
              description="Find rooms, buy & sell with students, and access 200+ free past papers."
              badge="Most Popular"
              gradient="from-blue-500 to-indigo-600"
              borderColor="border-blue-200"
              hoverBorder="hover:border-blue-400"
            />
            <RoleCard
              href="/signup/provider"
              icon={<Store size={28} />}
              title="I'm a Service Provider"
              description="Sell services and products to students near your campus. 100% free to list."
              badge="Free to list"
              gradient="from-purple-500 to-pink-600"
              borderColor="border-purple-200"
              hoverBorder="hover:border-purple-400"
            />
            <RoleCard
              href="/signup/account"
              icon={<Home size={28} />}
              title="I'm a Landlord"
              description="List rooms and boarding houses for students near your campus."
              gradient="from-emerald-500 to-teal-600"
              borderColor="border-emerald-200"
              hoverBorder="hover:border-emerald-400"
            />
          </div>

          {/* Trust strip */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] font-medium text-gray-500 sm:text-xs">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-500" />
              Free forever
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-blue-500" />
              Verified listings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap size={13} className="text-amber-500" />
              Built in Zambia 🇿🇲
            </span>
          </div>

          {/* Log in link */}
          <p className="mt-8 text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--nexora-primary)] hover:underline"
            >
              Log In
            </Link>
          </p>
        </div>
      </main>
    </PageTransition>
  );
}