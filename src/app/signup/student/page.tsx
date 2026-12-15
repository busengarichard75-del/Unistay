// src/app/signup/student/page.tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import SignupForm from "@/components/auth/SignupForm";
import { PageTransition } from "@/components/PageTransition";

export default function StudentSignupPage() {
  return (
    <PageTransition>
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)] px-4 py-16">
        <div className="w-full max-w-md">
          <Link
            href="/signup"
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-primary)]"
          >
            <ArrowLeft size={14} />
            Back
          </Link>
          <h1 className="mb-6 text-center text-2xl font-bold text-[var(--nexora-text-primary)]">
            Create your Student account
          </h1>
          <SignupForm />
        </div>
      </main>
    </PageTransition>
  );
}