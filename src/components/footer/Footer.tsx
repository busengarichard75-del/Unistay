// src/components/footer/Footer.tsx
import Link from "next/link";
import {
  Phone, Mail, MapPin, Home, HelpCircle, Shield, Heart, Info, MessageCircle,
  BookOpen, Building2, Newspaper, Wallet, Wrench, ShoppingBag, GraduationCap,
  Users, Sparkles,
} from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-gradient-to-b from-white to-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10">
        {/* Top grid — 4 columns */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {/* About */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-2">
            <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
              About Peza ZM
            </h3>
            <p className="text-xs leading-relaxed text-gray-600">
              Accommodation, services, marketplace, cost calculator, and a free
              study library — built for Zambian students, from students.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-gray-500">
              <Heart size={12} className="text-red-400" fill="currentColor" />
              <span>Made in Zambia</span>
            </div>
            <Link
              href="/about/busenga-technologies"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline"
            >
              <Building2 size={12} /> Operated by Busenga Technologies
            </Link>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
              Contact
            </h3>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="tel:+260771319817"
                  className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <Phone size={11} className="text-gray-400 shrink-0" />
                  +260 771 319 817
                </a>
              </li>
              <li>
                <a
                  href="mailto:pezaaccommodation@gmail.com"
                  className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline break-all"
                >
                  <Mail size={11} className="text-gray-400 shrink-0" />
                  pezaaccommodation@gmail.com
                </a>
              </li>
              <li className="flex items-center gap-1.5 text-[11px] text-gray-500">
                <MapPin size={11} className="text-gray-400 shrink-0" />
                Lusaka, Zambia
              </li>
            </ul>
          </div>

          {/* Explore */}
          <div>
            <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
              Explore
            </h3>
            <ul className="space-y-1.5">
              <li>
                <Link href="/" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Home size={11} className="text-gray-400 shrink-0" /> Home
                </Link>
              </li>
              <li>
                <Link href="/marketplace" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <ShoppingBag size={11} className="text-gray-400 shrink-0" /> Marketplace
                </Link>
              </li>
              <li>
                <Link href="/services" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Wrench size={11} className="text-gray-400 shrink-0" /> Services
                </Link>
              </li>
              <li>
                <Link href="/library" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <BookOpen size={11} className="text-gray-400 shrink-0" /> Library
                </Link>
              </li>
              <li>
                <Link href="/cost-of-living" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Wallet size={11} className="text-gray-400 shrink-0" /> Cost of Living
                </Link>
              </li>
            </ul>
          </div>

          {/* More */}
          <div>
            <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
              More
            </h3>
            <ul className="space-y-1.5">
              <li>
                <Link href="/articles" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Newspaper size={11} className="text-gray-400 shrink-0" /> Peza Insights
                </Link>
              </li>
              <li>
                <Link href="/guides" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <GraduationCap size={11} className="text-gray-400 shrink-0" /> Student Guides
                </Link>
              </li>
              <li>
                <Link href="/campus-match" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Users size={11} className="text-gray-400 shrink-0" /> Campus Match
                </Link>
              </li>
              <li>
                <Link href="/why-peza" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <Sparkles size={11} className="text-gray-400 shrink-0" /> Why Peza
                </Link>
              </li>
              <li>
                <Link href="/help" className="flex items-center gap-1.5 text-[11px] text-blue-600 hover:text-blue-700 hover:underline">
                  <HelpCircle size={11} className="text-gray-400 shrink-0" /> Help & Contact
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Cost of Living by campus — dedicated row */}
        <div className="mt-8 border-t border-gray-100 pt-6">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
            <Wallet size={11} /> Cost of Living by Campus
          </h4>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
            <Link href="/cost-of-living" className="text-blue-600 hover:text-blue-700 hover:underline font-semibold">
              All campuses
            </Link>
            <Link href="/cost-of-living/unza" className="text-blue-600 hover:text-blue-700 hover:underline">UNZA</Link>
            <Link href="/cost-of-living/cbu" className="text-blue-600 hover:text-blue-700 hover:underline">CBU</Link>
            <Link href="/cost-of-living/mukuba" className="text-blue-600 hover:text-blue-700 hover:underline">Mukuba</Link>
            <Link href="/cost-of-living/mulungushi" className="text-blue-600 hover:text-blue-700 hover:underline">Mulungushi</Link>
            <Link href="/cost-of-living/unilus" className="text-blue-600 hover:text-blue-700 hover:underline">UNILUS</Link>
            <Link href="/cost-of-living/cavendish" className="text-blue-600 hover:text-blue-700 hover:underline">Cavendish</Link>
          </div>
        </div>

        {/* Popular Campuses */}
        <div className="mt-5">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
            <Home size={11} /> Accommodation by Campus
          </h4>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
            <Link href="/housing/unza" className="text-blue-600 hover:text-blue-700 hover:underline">UNZA Accommodation</Link>
            <Link href="/housing/cbu" className="text-blue-600 hover:text-blue-700 hover:underline">CBU Accommodation</Link>
            <Link href="/housing/mukuba" className="text-blue-600 hover:text-blue-700 hover:underline">Mukuba Accommodation</Link>
            <Link href="/housing/mulungushi" className="text-blue-600 hover:text-blue-700 hover:underline">Mulungushi Accommodation</Link>
            <Link href="/housing/unilus" className="text-blue-600 hover:text-blue-700 hover:underline">UNILUS Accommodation</Link>
            <Link href="/housing/cavendish" className="text-blue-600 hover:text-blue-700 hover:underline">Cavendish Accommodation</Link>
          </div>
        </div>

        {/* Trust & Legal */}
        <div className="mt-5">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--nexora-primary)]">
            <Shield size={11} /> Trust & Legal
          </h4>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
            <Link href="/legal#privacy" className="text-blue-600 hover:text-blue-700 hover:underline">Privacy Policy</Link>
            <Link href="/legal#terms" className="text-blue-600 hover:text-blue-700 hover:underline">Terms of Service</Link>
            <Link href="/refund-policy" className="text-blue-600 hover:text-blue-700 hover:underline">Refund Policy</Link>
            <Link href="/legal" className="text-blue-600 hover:text-blue-700 hover:underline">All Policies</Link>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 border-t border-gray-200 pt-5 text-center">
          <p className="text-[10px] text-gray-400 leading-relaxed">
            Peza ZM is a digital platform operated by <strong className="text-gray-600">Busenga Technologies</strong>, a registered business name in Zambia.
          </p>
          <p className="mt-1 text-[10px] text-gray-400">
            &copy; {new Date().getFullYear()} Busenga Technologies. All rights reserved. · Reg No: 320261082152
          </p>
        </div>
      </div>
    </footer>
  );
}