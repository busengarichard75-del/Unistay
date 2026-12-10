// src/app/booking/confirmation/[id]/page.tsx
"use client";

import { ConfirmationContent } from "@/components/booking/ConfirmationContent";
import { Navbar } from "@/components/navbar/Navbar";

export default function BookingConfirmationPage() {
  return (
    <main className="min-h-screen bg-[var(--nexora-surface)]">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 py-8">
        <ConfirmationContent />
      </div>
    </main>
  );
}