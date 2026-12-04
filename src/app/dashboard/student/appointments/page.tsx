// src/app/dashboard/student/appointments/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { BackButton } from "@/components/ui/BackButton";
import { getStudentAppointments } from "@/services/appointmentService";
import { Appointment } from "@/types/appointment";
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
  RefreshCw,
  AlertCircle,
  Check,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

type Tab = "pending" | "confirmed" | "history";

export default function StudentAppointmentsPage() {
  const { user, isLoading } = useRequireAuth();
  const router = useRouter();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("pending");

  const loadAppointments = async () => {
    if (!user) return;
    setIsFetching(true);
    try {
      const data = await getStudentAppointments(user.uid);
      setAppointments(data);
    } catch {
      toast.error("Failed to load appointments.");
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, [user]);

  if (isLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <Loader2 size={24} className="animate-spin text-gray-400" />
      </main>
    );
  }

  const filtered = appointments.filter((a) => {
    if (activeTab === "pending") return a.status === "pending";
    if (activeTab === "confirmed") return a.status === "confirmed";
    return a.status === "completed" || a.status === "cancelled";
  });

  const pendingCount = appointments.filter((a) => a.status === "pending").length;
  const confirmedCount = appointments.filter((a) => a.status === "confirmed").length;

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6">
      <div className="container-medium">
        <div className="mb-4 flex items-center justify-between">
          <BackButton />
          <button
            onClick={loadAppointments}
            disabled={isFetching}
            className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-indigo-600"
          >
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} /> Refresh
          </button>
        </div>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
            <CalendarDays size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Appointments</h1>
            <p className="text-sm text-gray-500">Track every service booking you've requested.</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex gap-2 rounded-xl bg-gray-900/5 p-1">
          <button
            onClick={() => setActiveTab("pending")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-colors ${
              activeTab === "pending"
                ? "bg-white text-amber-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Pending
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] text-white">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("confirmed")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-colors ${
              activeTab === "confirmed"
                ? "bg-white text-emerald-600 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Confirmed
            {confirmedCount > 0 && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] text-white">
                {confirmedCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold transition-colors ${
              activeTab === "history"
                ? "bg-white text-gray-800 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            History
          </button>
        </div>

        {isFetching ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-white shadow-sm" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-16 text-center">
            <AlertCircle size={32} className="mx-auto mb-3 text-gray-300" />
            <p className="text-sm font-medium text-gray-500">
              {activeTab === "pending"
                ? "No pending appointments."
                : activeTab === "confirmed"
                ? "No confirmed appointments."
                : "No completed or cancelled appointments."}
            </p>
            {activeTab === "pending" && (
              <Link
                href="/services"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Browse services →
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((apt) => (
              <div
                key={apt.id}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-gray-900">
                      {apt.serviceTitle}
                    </h3>
                    {apt.notes && (
                      <p className="mt-1 inline-block rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-700">
                        Note: {apt.notes}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="flex items-center justify-end gap-1.5 text-sm font-bold text-indigo-600">
                      <CalendarDays size={14} /> {apt.date}
                    </p>
                    <p className="mt-1 flex items-center justify-end gap-1.5 text-xs text-gray-500">
                      <Clock size={14} /> {apt.time}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize ${
                      apt.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-700"
                        : apt.status === "cancelled"
                        ? "bg-red-50 text-red-700"
                        : apt.status === "completed"
                        ? "bg-gray-100 text-gray-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {apt.status === "confirmed" && <CheckCircle2 size={14} />}
                    {apt.status === "cancelled" && <XCircle size={14} />}
                    {apt.status === "completed" && <Check size={14} />}
                    {apt.status === "pending" && <Clock size={14} />}
                    {apt.status}
                  </span>

                  {apt.status === "pending" && (
                    <p className="text-xs text-gray-500">⏳ Waiting for provider to confirm…</p>
                  )}
                  {apt.status === "confirmed" && (
                    <p className="text-xs text-emerald-700">✓ Confirmed! Provider will be in touch.</p>
                  )}
                  {apt.status === "cancelled" && (
                    <p className="text-xs text-red-600">Provider couldn't make this time.</p>
                  )}
                  {apt.status === "completed" && (
                    <p className="text-xs text-gray-500">Service completed.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}