// src/components/library/LibraryFunnel.tsx
"use client";

import Link from "next/link";
import { MessageCircle, Home, Wrench, ShoppingBag, ArrowRight } from "lucide-react";
import { getUniversityFullName } from "@/lib/universityLabels";

interface LibraryFunnelProps {
  universityId: string | null;
}

const WHATSAPP_NUMBER = "260771319817";

export function LibraryFunnel({ universityId }: LibraryFunnelProps) {
  const uniName = universityId ? getUniversityFullName(universityId) : null;

  const whatsappMessage = uniName
    ? `Hi Peza, notify me when rooms near ${uniName} are available.`
    : `Hi Peza, notify me when new rooms are available near my campus.`;

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage)}`;

  const roomsHref = universityId ? `/housing/${universityId}` : "/";

  return (
    <section className="mt-2 flex flex-col gap-3">
      {/* WhatsApp CTA — full width, brand green */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 p-4 text-white shadow-md transition-all hover:shadow-lg hover:scale-[1.01] active:scale-[0.99]"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
          <MessageCircle size={20} fill="currentColor" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Get new room alerts on WhatsApp</p>
          <p className="truncate text-[11px] text-white/90">
            {uniName
              ? `Be the first to know when rooms near ${uniName} are available`
              : "Be the first to know when new rooms are available near you"}
          </p>
        </div>
        <ArrowRight
          size={16}
          className="shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5"
        />
      </a>

      {/* 3 exit cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Find rooms */}
        <Link
          href={roomsHref}
          className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Home size={18} />
          </div>
          <p className="text-sm font-bold text-gray-900 transition-colors group-hover:text-blue-600">
            Find rooms{uniName && ` near ${uniName}`}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500">
            Verified hostels, beds, and student housing
          </p>
        </Link>

        {/* Book a service */}
        <Link
          href="/services"
          className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-600">
            <Wrench size={18} />
          </div>
          <p className="text-sm font-bold text-gray-900 transition-colors group-hover:text-cyan-600">
            Book a service
          </p>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500">
            Barbers, printers, tutors, repairs and more
          </p>
        </Link>

        {/* Shop the marketplace */}
        <Link
          href="/marketplace"
          className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-orange-600">
            <ShoppingBag size={18} />
          </div>
          <p className="text-sm font-bold text-gray-900 transition-colors group-hover:text-orange-600">
            Shop the marketplace
          </p>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500">
            Phones, books, fashion, furniture, food
          </p>
        </Link>
      </div>
    </section>
  );
}