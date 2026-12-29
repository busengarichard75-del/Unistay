// src/app/admin/activity/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  limit,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bell,
  Home,
  Wrench,
  ShoppingBag,
  MessageCircle,
  RefreshCw,
  CheckCheck,
  ChevronDown,
  User as UserIcon,
  Phone,
  Activity,
} from "lucide-react";
import { AdminPasswordGate } from "@/components/admin/AdminPasswordGate";

interface ActivityNotif {
  id: string;
  type: "admin_booking" | "admin_appointment" | "admin_product_tap";
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  link?: string;
  metadata?: Record<string, any>;
}

interface OwnerInfo {
  phone?: string;
  fullName?: string;
  businessName?: string;
  whatsapp?: string;
  email?: string;
}

type FilterType =
  | "all"
  | "admin_booking"
  | "admin_appointment"
  | "admin_product_tap";

const TYPE_META: Record<
  string,
  { icon: typeof Home; label: string; color: string; bg: string }
> = {
  admin_booking: {
    icon: Home,
    label: "Booking",
    color: "text-blue-700",
    bg: "bg-blue-100",
  },
  admin_appointment: {
    icon: Wrench,
    label: "Appointment",
    color: "text-purple-700",
    bg: "bg-purple-100",
  },
  admin_product_tap: {
    icon: ShoppingBag,
    label: "Product Interest",
    color: "text-orange-700",
    bg: "bg-orange-100",
  },
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

function normalizePhone(phone?: string): string | null {
  if (!phone) return null;
  let p = phone.replace(/\s+/g, "").replace(/[^\d+]/g, "");
  p = p.replace(/^\+/, "");
  if (p.startsWith("0")) p = "260" + p.slice(1);
  return p.length >= 9 ? p : null;
}

function buildOwnerMessage(notif: ActivityNotif): string {
  const m = notif.metadata || {};
  if (notif.type === "admin_booking") {
    const studentName = m.studentName || "A student";
    const studentPhone = m.studentPhone ? ` (${m.studentPhone})` : "";
    const listing = m.propertyTitle || "your property";
    return `Hi, this is pezazm Admin. ${studentName}${studentPhone} just requested a bed at "${listing}". Please check your pezazm dashboard to approve or decline, and reach out to them directly if needed.`;
  }
  if (notif.type === "admin_appointment") {
    const studentName = m.studentName || "A student";
    const studentPhone = m.studentPhone ? ` (${m.studentPhone})` : "";
    const listing = m.serviceTitle || "your service";
    const when = m.date && m.time ? ` on ${m.date} at ${m.time}` : "";
    return `Hi, this is pezazm Admin. ${studentName}${studentPhone} requested "${listing}"${when}. Please check your pezazm dashboard to confirm the appointment.`;
  }
  if (notif.type === "admin_product_tap") {
    const studentName = m.tappedByName || "A student";
    const listing = m.productName || "your product";
    return `Hi, this is pezazm Admin. ${studentName} just tapped WhatsApp on "${listing}". They may be in touch soon — please respond promptly.`;
  }
  return "Hi, this is pezazm Admin.";
}

function AdminActivityPageInner() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [notifs, setNotifs] = useState<ActivityNotif[]>([]);
  const [owners, setOwners] = useState<Record<string, OwnerInfo>>({});
  const [isFetching, setIsFetching] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isAdmin = user ? isAdminEmail(user.email) : false;

  useEffect(() => {
    if (isLoading) return;
    if (!user || !isAdmin) {
      router.push("/");
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isLoading, isAdmin]);

  async function loadAll() {
    if (!user) return;
    setIsFetching(true);
    try {
      const q = query(
        collection(db, "notifications"),
        where("userId", "==", user.uid),
        limit(200)
      );
      const snap = await getDocs(q);
      const adminTypes = [
        "admin_booking",
        "admin_appointment",
        "admin_product_tap",
      ];
      const allNotifs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as ActivityNotif))
        .filter((n) => adminTypes.includes(n.type))
        .sort((a, b) => b.createdAt - a.createdAt);

      setNotifs(allNotifs);

      const ownerIds = new Set<string>();
      allNotifs.forEach((n) => {
        const m = n.metadata || {};
        if (m.landlordId) ownerIds.add(m.landlordId);
        if (m.providerId) ownerIds.add(m.providerId);
        if (m.ownerId) ownerIds.add(m.ownerId);
      });

      if (ownerIds.size > 0) {
        const ownerMap: Record<string, OwnerInfo> = {};
        await Promise.all(
          Array.from(ownerIds).map(async (uid) => {
            try {
              const os = await getDoc(doc(db, "users", uid));
              if (os.exists()) ownerMap[uid] = os.data() as OwnerInfo;
            } catch {
              // silent
            }
          })
        );
        setOwners(ownerMap);
      }
    } catch (err) {
      console.error("Activity load failed:", err);
      toast.error("Failed to load activity");
    } finally {
      setIsFetching(false);
    }
  }

  async function markRead(id: string) {
    try {
      await updateDoc(doc(db, "notifications", id), { read: true });
      setNotifs((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.warn("Mark read failed:", err);
    }
  }

  async function markAllRead() {
    const unread = notifs.filter((n) => !n.read);
    if (unread.length === 0) return;
    await Promise.all(unread.map((n) => markRead(n.id)));
    toast.success(`Marked ${unread.length} as read`);
  }

  function toggleExpand(n: ActivityNotif) {
    if (expandedId === n.id) {
      setExpandedId(null);
    } else {
      setExpandedId(n.id);
      if (!n.read) markRead(n.id);
    }
  }

  const filtered = useMemo(() => {
    if (filter === "all") return notifs;
    return notifs.filter((n) => n.type === filter);
  }, [notifs, filter]);

  const counts = useMemo(
    () => ({
      all: notifs.length,
      admin_booking: notifs.filter((n) => n.type === "admin_booking").length,
      admin_appointment: notifs.filter((n) => n.type === "admin_appointment")
        .length,
      admin_product_tap: notifs.filter((n) => n.type === "admin_product_tap")
        .length,
      unread: notifs.filter((n) => !n.read).length,
    }),
    [notifs]
  );

  if (isLoading || isFetching) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <div className="text-center">
          <RefreshCw
            size={24}
            className="animate-spin text-gray-400 mx-auto mb-2"
          />
          <p className="text-sm text-gray-500">Loading activity...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6 pb-20">
      <div className="mx-auto w-full max-w-5xl px-4">
        <button
          onClick={() => router.back()}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-primary)]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-600 via-red-600 to-pink-600 p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Activity size={28} />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-extrabold sm:text-2xl">
                Activity Monitor
              </h1>
              <p className="mt-1 max-w-lg text-sm text-white/90">
                Real-time feed of every booking, appointment, and product
                interest across pezazm. Contact owners with one tap.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={loadAll}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm hover:bg-white/30"
              >
                <RefreshCw size={12} /> Refresh
              </button>
              {counts.unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm hover:bg-white/30"
                >
                  <CheckCheck size={12} /> Mark {counts.unread} read
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <FilterChip
            active={filter === "all"}
            onClick={() => setFilter("all")}
            icon={<Bell size={14} />}
            label={`All (${counts.all})`}
          />
          <FilterChip
            active={filter === "admin_booking"}
            onClick={() => setFilter("admin_booking")}
            icon={<Home size={14} />}
            label={`Bookings (${counts.admin_booking})`}
          />
          <FilterChip
            active={filter === "admin_appointment"}
            onClick={() => setFilter("admin_appointment")}
            icon={<Wrench size={14} />}
            label={`Appointments (${counts.admin_appointment})`}
          />
          <FilterChip
            active={filter === "admin_product_tap"}
            onClick={() => setFilter("admin_product_tap")}
            icon={<ShoppingBag size={14} />}
            label={`Product Interest (${counts.admin_product_tap})`}
          />
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-gray-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <Activity size={28} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">
              No activity yet
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {filter === "all"
                ? "Bookings, appointments, and product interest will appear here."
                : "Nothing matching this filter."}
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {filtered.map((n) => {
              const meta = TYPE_META[n.type];
              const Icon = meta.icon;
              const m = n.metadata || {};
              const ownerId = m.landlordId || m.providerId || m.ownerId;
              const owner = ownerId ? owners[ownerId] : undefined;
              const ownerPhone = owner?.whatsapp || owner?.phone;
              const normalizedPhone = normalizePhone(ownerPhone);
              const ownerDisplay =
                owner?.businessName || owner?.fullName || "the owner";
              const expanded = expandedId === n.id;
              const waLink = normalizedPhone
                ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
                    buildOwnerMessage(n)
                  )}`
                : null;

              return (
                <div
                  key={n.id}
                  className={`rounded-2xl border bg-white shadow-sm transition-all ${
                    !n.read
                      ? "border-red-200 ring-1 ring-red-100"
                      : "border-gray-200"
                  }`}
                >
                  <button
                    onClick={() => toggleExpand(n)}
                    className="flex w-full items-start gap-3 p-4 text-left hover:bg-gray-50/50 transition-colors"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bg} ${meta.color}`}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.bg} ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                        {!n.read && (
                          <span
                            className="inline-flex h-2 w-2 rounded-full bg-red-500"
                            aria-label="Unread"
                          />
                        )}
                        <span className="ml-auto text-[11px] text-gray-400">
                          {timeAgo(n.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-gray-900">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-sm text-gray-600">{n.body}</p>
                    </div>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-gray-400 transition-transform ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {expanded && (
                    <div className="border-t border-gray-100 p-4 space-y-3">
                      {(m.studentName || m.tappedByName) && (
                        <DetailRow
                          icon={<UserIcon size={14} />}
                          label="Student"
                          value={
                            <>
                              {m.studentName || m.tappedByName}
                              {m.studentPhone && (
                                <span className="ml-2 text-gray-500">
                                  · {m.studentPhone}
                                </span>
                              )}
                            </>
                          }
                        />
                      )}

                      {owner && (
                        <DetailRow
                          icon={<UserIcon size={14} />}
                          label="Owner"
                          value={
                            <>
                              {ownerDisplay}
                              {(owner.phone || owner.whatsapp) && (
                                <span className="ml-2 text-gray-500">
                                  · {owner.whatsapp || owner.phone}
                                </span>
                              )}
                            </>
                          }
                        />
                      )}

                      {m.propertyTitle && (
                        <DetailRow
                          icon={<Home size={14} />}
                          label="Property"
                          value={
                            <>
                              {m.propertyTitle}
                              {m.price && (
                                <span className="ml-2 text-gray-500">
                                  · K{Number(m.price).toLocaleString()}
                                  {m.paymentPeriod === "termly"
                                    ? "/term"
                                    : "/mo"}
                                </span>
                              )}
                            </>
                          }
                        />
                      )}
                      {m.serviceTitle && (
                        <DetailRow
                          icon={<Wrench size={14} />}
                          label="Service"
                          value={
                            <>
                              {m.serviceTitle}
                              {m.date && (
                                <span className="ml-2 text-gray-500">
                                  · {m.date}
                                  {m.time && ` at ${m.time}`}
                                </span>
                              )}
                            </>
                          }
                        />
                      )}
                      {m.productName && (
                        <DetailRow
                          icon={<ShoppingBag size={14} />}
                          label="Product"
                          value={
                            <>
                              {m.productName}
                              {m.price && (
                                <span className="ml-2 text-gray-500">
                                  · K{Number(m.price).toLocaleString()}
                                </span>
                              )}
                            </>
                          }
                        />
                      )}

                      <div className="flex flex-wrap gap-2 pt-2">
                        {waLink ? (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                          >
                            <MessageCircle size={13} /> Contact Owner on
                            WhatsApp
                          </a>
                        ) : owner ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-4 py-2 text-xs font-medium text-gray-500">
                            <Phone size={13} /> No phone on file for owner
                          </span>
                        ) : null}

                        {ownerId && (
                          <Link
                            href={`/provider/${ownerId}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            View Owner Profile
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function FilterChip({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
        active
          ? "bg-[var(--nexora-primary)] text-white shadow-md"
          : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="mt-0.5 text-gray-400 shrink-0">{icon}</span>
      <span className="font-semibold text-gray-500 shrink-0 w-20">
        {label}:
      </span>
      <span className="text-gray-800 flex-1">{value}</span>
    </div>
  );
}

export default function AdminActivityPage() {
  return (
    <AdminPasswordGate>
      <AdminActivityPageInner />
    </AdminPasswordGate>
  );
}