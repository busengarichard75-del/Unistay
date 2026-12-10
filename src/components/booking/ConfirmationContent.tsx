// src/components/booking/ConfirmationContent.tsx
"use client";

import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Booking } from "@/types/booking";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { QRCodeDisplay } from "@/components/booking/QRCodeDisplay";
import { ConfirmationActions } from "@/components/booking/ConfirmationActions";
import { useAuth } from "@/lib/AuthContext";
import {
  CheckCircle,
  Clock,
  XCircle,
  Home,
  User,
  Phone,
  MapPin,
  Calendar,
  DollarSign,
  ShieldCheck,
  Loader2,
  Lock,
  AlertTriangle,
} from "lucide-react";

export function ConfirmationContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const id = params?.id;

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);
  const [landlordName, setLandlordName] = useState<string | null>(null);
  const [landlordPhone, setLandlordPhone] = useState<string | null>(null);

  const isAdmin =
    user?.email &&
    ["admin@unistay.com", "busengarichard75@gmail.com"].includes(user.email);

  useEffect(() => {
    // Wait for auth to resolve before fetching
    if (authLoading) return;
    if (!id) return;

    // Not signed in → don't even try (rules would deny anyway)
    if (!user) {
      setLoading(false);
      setAccessDenied(true);
      return;
    }

    let active = true;
    const fetchData = async () => {
      try {
        const docRef = doc(db, "bookings", id);
        const snap = await getDoc(docRef);
        if (!active) return;

        if (!snap.exists()) {
          setNotFoundError(true);
          setLoading(false);
          return;
        }

        const data = { id: snap.id, ...snap.data() } as Booking;

        // Extra UI check (rules already enforce this on read)
        const isOwner =
          data.studentId === user.uid ||
          data.landlordId === user.uid ||
          !!isAdmin;
        if (!isOwner) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }

        setBooking(data);

        // Fetch landlord contact only if confirmed
        if (data.status === "confirmed" && data.landlordId) {
          try {
            const userSnap = await getDoc(doc(db, "users", data.landlordId));
            if (userSnap.exists()) {
              const u = userSnap.data();
              setLandlordName(
                u?.fullName || u?.name || u?.displayName || "Landlord"
              );
              setLandlordPhone(u?.phone || "Not provided");
            }
          } catch {
            // silent — landlord lookup failed but booking still shows
          }
        }
      } catch (error: any) {
        if (!active) return;
        // Firestore throws `permission-denied` when rules block — treat as access denied
        if (error?.code === "permission-denied") {
          setAccessDenied(true);
        } else {
          console.error("Error fetching booking:", error);
          setNotFoundError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user, authLoading]);

  // ─── Loading ───
  if (authLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <Loader2 size={28} className="animate-spin text-[var(--nexora-primary)] mx-auto" />
          <p className="mt-3 text-sm text-gray-500">Loading your booking pass…</p>
        </div>
      </div>
    );
  }

  // ─── Not signed in ───
  if (!user) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
          <Lock size={24} />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Sign in to view</h2>
        <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
          Booking passes are private. Sign in with the account you used to book.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nexora-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--nexora-primary-hover)]"
          >
            Sign in
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }

  // ─── Access denied (someone else's booking) ───
  if (accessDenied) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-500">
          <AlertTriangle size={24} />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
        <p className="mt-2 text-sm text-gray-600 max-w-sm mx-auto">
          This booking doesn&apos;t belong to your account. If you believe this is
          an error, contact Peza support.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2">
          <Link
            href="/dashboard/student"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nexora-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--nexora-primary-hover)]"
          >
            My bookings
          </Link>
          <a
            href="tel:+260771319817"
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Phone size={14} /> Support
          </a>
        </div>
      </div>
    );
  }

  // ─── Not found ───
  if (notFoundError || !booking) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <XCircle size={24} />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Booking not found</h2>
        <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
          This booking doesn&apos;t exist or has been removed.
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-full bg-[var(--nexora-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--nexora-primary-hover)]"
        >
          Go home
        </Link>
      </div>
    );
  }

  // ─── Success — render booking pass ───
  const hasConfirmation = booking.confirmationId && booking.confirmationCode;
  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://pezazm.com";
  const verifyUrl = `${baseUrl}/verify/${booking.id}?token=${booking.verificationToken || ""}`;
  const isConfirmed = booking.status === "confirmed";
  const isApproved = booking.status === "approved";

  const statusConfig: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
    confirmed: { label: "Confirmed", color: "text-green-700", bg: "bg-green-50 border-green-200", icon: <CheckCircle size={18} className="text-green-600" /> },
    approved: { label: "Approved", color: "text-blue-700", bg: "bg-blue-50 border-blue-200", icon: <Clock size={18} className="text-blue-600" /> },
    requested: { label: "Pending", color: "text-amber-700", bg: "bg-amber-50 border-amber-200", icon: <Clock size={18} className="text-amber-600" /> },
    rejected: { label: "Rejected", color: "text-red-700", bg: "bg-red-50 border-red-200", icon: <XCircle size={18} className="text-red-600" /> },
    expired: { label: "Expired", color: "text-gray-700", bg: "bg-gray-50 border-gray-200", icon: <XCircle size={18} className="text-gray-600" /> },
  };
  const statusInfo = statusConfig[booking.status] || {
    label: booking.status || "Unknown",
    color: "text-gray-700",
    bg: "bg-gray-50 border-gray-200",
    icon: <Clock size={18} className="text-gray-600" />,
  };

  return (
    <>
      <div id="confirmation-card" className="bg-white rounded-2xl shadow-xl overflow-hidden print:shadow-none print:rounded-none">
        {/* Header */}
        <div className="bg-gradient-to-r from-[var(--nexora-navy)] to-[var(--nexora-primary)] px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Peza Booking Pass</h1>
              <p className="text-sm text-white/70">Official accommodation confirmation</p>
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5">
              <ShieldCheck size={14} className="text-white/70" />
              <span className="text-xs font-medium text-white/80">Verified</span>
            </div>
          </div>
        </div>

        {/* Status badge */}
        <div className={`mx-6 mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 ${statusInfo.bg}`}>
          {statusInfo.icon}
          <span className={`text-sm font-semibold ${statusInfo.color}`}>{statusInfo.label}</span>
          {booking.confirmationId && (
            <span className="ml-auto text-xs text-gray-400 font-mono">#{booking.confirmationId}</span>
          )}
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-gray-50 p-3.5 border border-gray-100">
              <div className="flex items-center gap-2 text-xs text-gray-400 mb-1"><Home size={14} /><span>Property</span></div>
              <p className="text-sm font-semibold text-gray-900">{booking.propertyTitle}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3.5 border border-gray-100">
              <div className="flex items-center gap-2 text-xs text-gray-400 mb-1"><User size={14} /><span>Student</span></div>
              <p className="text-sm font-semibold text-gray-900">{booking.studentName}</p>
              <p className="text-xs text-gray-400">ID: {booking.studentNumber || "N/A"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-3 border border-gray-100">
              <div className="flex items-center gap-1.5 text-[10px] text-gray-400"><DollarSign size={12} /><span>Price</span></div>
              <p className="text-sm font-semibold text-gray-900">K{booking.price.toLocaleString()}<span className="text-xs font-normal text-gray-400">/{booking.paymentPeriod === "termly" ? "term" : "month"}</span></p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 border border-gray-100">
              <div className="flex items-center gap-1.5 text-[10px] text-gray-400"><MapPin size={12} /><span>Bed Space</span></div>
              <p className="text-sm font-semibold text-gray-900">{booking.bedSpaceId}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 border border-gray-100">
              <div className="flex items-center gap-1.5 text-[10px] text-gray-400"><Calendar size={12} /><span>Requested</span></div>
              <p className="text-sm font-semibold text-gray-900">{new Date(booking.createdAt).toLocaleDateString()}</p>
            </div>
            {booking.approvedAt && (
              <div className="rounded-lg bg-gray-50 p-3 border border-gray-100">
                <div className="flex items-center gap-1.5 text-[10px] text-gray-400"><CheckCircle size={12} /><span>Approved</span></div>
                <p className="text-sm font-semibold text-gray-900">{new Date(booking.approvedAt).toLocaleDateString()}</p>
              </div>
            )}
            {booking.confirmedAt && (
              <div className="rounded-lg bg-gray-50 p-3 border border-gray-100">
                <div className="flex items-center gap-1.5 text-[10px] text-gray-400"><ShieldCheck size={12} /><span>Confirmed</span></div>
                <p className="text-sm font-semibold text-gray-900">{new Date(booking.confirmedAt).toLocaleDateString()}</p>
              </div>
            )}
          </div>

          {isConfirmed && landlordName && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-green-700 mb-1.5"><Phone size={14} /><span>Landlord Contact Details</span></div>
              <div className="flex flex-col gap-0.5 text-sm">
                <p><span className="font-medium text-gray-700">Name:</span> {landlordName}</p>
                <p><span className="font-medium text-gray-700">Phone:</span> {landlordPhone}</p>
              </div>
              <p className="mt-1 text-xs text-green-600">📌 Contact your landlord directly for check-in arrangements.</p>
            </div>
          )}

          {isApproved && !isConfirmed && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-center">
              <p className="text-sm text-blue-700">📌 Landlord contact details will appear here after your booking is confirmed.</p>
            </div>
          )}

          {hasConfirmation && booking.status !== "rejected" && booking.status !== "expired" && (
            <div className="border-t border-gray-200 pt-4">
              <div className="flex flex-col items-center">
                <p className="text-xs text-gray-400 mb-2">Scan to verify this booking</p>
                <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-200">
                  <QRCodeDisplay value={verifyUrl} size={160} />
                </div>
                <p className="text-xs text-gray-400 mt-2 font-mono">Code: {booking.confirmationCode}</p>
              </div>
            </div>
          )}

          <div className="border-t border-gray-100 pt-4 text-center text-[10px] text-gray-400">
            <p>This confirmation is valid for the stated booking.</p>
            <p className="mt-0.5">For questions, contact Peza support at +260 771 319 817 or pezaaccommodation@gmail.com</p>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <ConfirmationActions />
      </div>
    </>
  );
}