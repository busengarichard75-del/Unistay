// src/app/dashboard/provider/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { auth } from "@/lib/firebase";
import { BackButton } from "@/components/ui/BackButton";
import { getUniversityFullName } from "@/lib/universityLabels";
import { getServicesByOwner, deleteService, updateService } from "@/services/serviceService";
import { getProductsByOwner, deleteProduct, updateProduct } from "@/services/productService";
import { Service, isServiceBoosted, isServiceDiscountActive, BoostDuration } from "@/types/service";
import { Product, isProductBoosted, isProductDiscountActive } from "@/types/product";
import { VerificationBanner } from "@/components/provider/VerificationBanner";
import { BoostListingModal } from "@/components/provider/BoostListingModal";
import { ShareMyShopCard } from "@/components/provider/ShareMyShopCard";
import { toast } from "sonner";
import {
  Eye, MessageCircle, Package, Store, Wrench, ShoppingBag,
  Trash2, Flame, Pencil, Zap, ChevronRight,
  CalendarDays, ShieldCheck, Star, Video,
} from "lucide-react";

function formatDiscountRemaining(expiresAt: number, now: number): string {
  const ms = expiresAt - now;
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return `${Math.max(1, Math.floor(ms / 60000))}m left`;
  if (hours < 24) return `${hours}h left`;
  return `${Math.floor(hours / 24)}d left`;
}

export default function ProviderDashboardPage() {
  const { user, isLoading } = useRequireAuth("service_provider");

  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [boostTarget, setBoostTarget] = useState<{ kind: "service" | "product"; id: string; title: string } | null>(null);

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      try {
        const [s, p] = await Promise.all([getServicesByOwner(user.uid), getProductsByOwner(user.uid)]);
        if (!active) return;
        setServices(s); setProducts(p);
      } catch {} finally { if (active) setIsFetching(false); }
    };
    load();
    return () => { active = false; };
  }, [user]);

  const allItems = [
    ...services.map((s) => ({ kind: "service" as const, data: s })),
    ...products.map((p) => ({ kind: "product" as const, data: p })),
  ];

  const totalViews = allItems.reduce((acc, x) => acc + (x.data.views || 0), 0);
  const totalContacts = allItems.reduce((acc, x) => acc + (x.data.whatsappClicks || 0), 0);
  const activeCount = allItems.filter((x) => x.data.status === "available").length;
  const boostedCount = allItems.filter((x) => x.kind === "service" ? isServiceBoosted(x.data as Service) : isProductBoosted(x.data as Product)).length;

  const mostViewed = [...allItems]
    .filter((x) => (x.data.views || 0) > 0)
    .sort((a, b) => (b.data.views || 0) - (a.data.views || 0))[0];

  async function handleDelete(kind: "service" | "product", id: string, label: string) {
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
    setBusyId(id);
    try {
      if (kind === "service") { await deleteService(id); setServices((prev) => prev.filter((s) => s.id !== id)); }
      else { await deleteProduct(id); setProducts((prev) => prev.filter((p) => p.id !== id)); }
      toast.success("Listing deleted.");
    } catch { toast.error("Failed to delete listing."); } finally { setBusyId(null); }
  }

  async function handleToggleStatus(kind: "service" | "product", id: string) {
    setBusyId(id);
    try {
      if (kind === "service") {
        const s = services.find((x) => x.id === id); if (!s) return;
        const next = s.status === "available" ? "inactive" : "available";
        await updateService(id, { status: next, updatedAt: Date.now() });
        setServices((prev) => prev.map((x) => (x.id === id ? { ...x, status: next } : x)));
      } else {
        const p = products.find((x) => x.id === id); if (!p) return;
        const next = p.status === "available" ? "sold" : "available";
        await updateProduct(id, { status: next, updatedAt: Date.now() });
        setProducts((prev) => prev.map((x) => (x.id === id ? { ...x, status: next } : x)));
      }
      toast.success("Status updated.");
    } catch { toast.error("Failed to update status."); } finally { setBusyId(null); }
  }

  // ⭐ ratings toggle
  async function handleToggleRatings(kind: "service" | "product", id: string, current: boolean) {
    setBusyId(id);
    try {
      const next = !current;
      if (kind === "service") {
        await updateService(id, { ratingsEnabled: next, updatedAt: Date.now() });
        setServices((prev) => prev.map((x) => (x.id === id ? { ...x, ratingsEnabled: next } : x)));
      } else {
        await updateProduct(id, { ratingsEnabled: next, updatedAt: Date.now() });
        setProducts((prev) => prev.map((x) => (x.id === id ? { ...x, ratingsEnabled: next } : x)));
      }
      toast.success(next ? "Reviews enabled for this listing" : "Reviews hidden for this listing");
    } catch {
      toast.error("Failed to update ratings setting");
    } finally {
      setBusyId(null);
    }
  }

  async function handleBoostConfirm(duration: BoostDuration, amount: number) {
    if (!boostTarget) return;
    try {
      const nowTs = Date.now();
      if (boostTarget.kind === "service") {
        await updateService(boostTarget.id, { boostRequested: true, boostRequestedAt: nowTs, boostRequestedDuration: duration, boostRequestedAmount: amount, updatedAt: nowTs });
        setServices((prev) => prev.map((s) => s.id === boostTarget.id ? { ...s, boostRequested: true, boostRequestedAt: nowTs, boostRequestedDuration: duration, boostRequestedAmount: amount } : s));
      } else {
        await updateProduct(boostTarget.id, { boostRequested: true, boostRequestedAt: nowTs, boostRequestedDuration: duration, boostRequestedAmount: amount, updatedAt: nowTs });
        setProducts((prev) => prev.map((p) => p.id === boostTarget.id ? { ...p, boostRequested: true, boostRequestedAt: nowTs, boostRequestedDuration: duration, boostRequestedAmount: amount } : p));
      }
      try {
        const token = await auth.currentUser?.getIdToken();
        if (token) await fetch("/api/boost-request", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ title: "⚡ New boost request", body: `${boostTarget.title} — K${amount.toFixed(2)} ${duration} payment pending` }) });
      } catch {}
      toast.success("Boost request sent! Admin will activate shortly.");
      setBoostTarget(null);
    } catch { toast.error("Failed to send boost request."); }
  }

  if (isLoading || !user) {
    return <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]"><p className="text-sm text-gray-500">Loading...</p></main>;
  }

  const displayName = user.businessName || user.fullName || user.email;
  const uniName = user.university ? getUniversityFullName(user.university) : "Your area";
  const providerLabel = user.providerType === "product" ? "Product Seller" : "Service Provider";
  const hasAnyListing = services.length + products.length > 0;
  const isVerified = (user.verificationStatus || "approved") === "approved";

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] pb-16">
      <div className="mx-auto w-full max-w-5xl px-3 pt-3 sm:px-4 sm:pt-6">
        <div className="mb-3">
          <BackButton />
        </div>

        {/* ─── WELCOME CARD ─── */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[var(--nexora-navy)] via-slate-900 to-slate-800 p-4 text-white shadow-lg sm:p-6">
          <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-blue-400/20 blur-3xl" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-gray-400 sm:text-xs">Welcome back</p>
              <h1 className="mt-0.5 truncate text-lg font-extrabold sm:text-2xl">{displayName}</h1>
              <p className="mt-0.5 truncate text-[11px] text-gray-300 sm:text-xs">
                {providerLabel} · {uniName}
              </p>
            </div>
            {isVerified && (
              <div className="flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300 sm:px-3 sm:py-1.5 sm:text-xs">
                <ShieldCheck size={11} className="sm:hidden" />
                <ShieldCheck size={14} className="hidden sm:block" />
                Verified
              </div>
            )}
          </div>
        </div>

        {/* ─── APPOINTMENTS (slim) ─── */}
        <Link
          href="/dashboard/provider/appointments"
          className="mt-3 flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2.5 transition-colors hover:bg-indigo-100"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <CalendarDays size={15} />
            </div>
            <div>
              <p className="text-xs font-bold text-indigo-900 sm:text-sm">Appointments</p>
              <p className="text-[10px] text-indigo-600 sm:text-xs">Manage service bookings</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-indigo-400" />
        </Link>

        {/* ─── SHOWCASE VIDEOS (slim) ─── */}
        <Link
          href="/dashboard/videos"
          className="mt-3 flex items-center justify-between rounded-xl border border-purple-100 bg-purple-50 px-3 py-2.5 transition-colors hover:bg-purple-100"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600 text-white shadow-sm">
              <Video size={15} />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-900 sm:text-sm">Showcase Videos</p>
              <p className="text-[10px] text-purple-600 sm:text-xs">Add a video demo to your listings</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-purple-400" />
        </Link>

        <div className="mt-3"><VerificationBanner user={user} /></div>

        {/* ─── STATS STRIP ─── */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          <StatBox icon={Eye} label="Views" value={totalViews} />
          <StatBox icon={MessageCircle} label="WhatsApp" value={totalContacts} />
          <StatBox icon={Package} label="Active" value={activeCount} />
          <StatBox icon={Zap} label="Boosted" value={boostedCount} />
        </div>

        {/* ─── MOST VIEWED ─── */}
        {mostViewed && (
          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
              <Flame size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-semibold uppercase tracking-wider text-amber-700">Most viewed</p>
              <p className="truncate text-xs font-medium text-amber-900">
                {mostViewed.kind === "service" ? (mostViewed.data as Service).title : (mostViewed.data as Product).name}
                <span className="ml-1.5 text-[10px] text-amber-700/80">· {mostViewed.data.views} views</span>
              </p>
            </div>
          </div>
        )}

        {/* ─── ADD LISTING (2 columns) ─── */}
        {isVerified ? (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
            <Link
              href="/dashboard/provider/add-listing?type=product"
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-3 text-center text-white shadow-md transition-all hover:shadow-lg active:scale-95 sm:p-4"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 sm:h-11 sm:w-11">
                <ShoppingBag size={18} className="sm:hidden" />
                <ShoppingBag size={22} className="hidden sm:block" />
              </div>
              <p className="text-xs font-bold leading-tight sm:text-sm">
                {products.length === 0 ? "Add Product" : "Add Another"}
              </p>
              <p className="text-[10px] leading-tight text-white/80 sm:text-xs">
                Sell items
              </p>
            </Link>

            <Link
              href="/dashboard/provider/add-listing?type=service"
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-br from-purple-600 to-pink-500 p-3 text-center text-white shadow-md transition-all hover:shadow-lg active:scale-95 sm:p-4"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 sm:h-11 sm:w-11">
                <Wrench size={18} className="sm:hidden" />
                <Wrench size={22} className="hidden sm:block" />
              </div>
              <p className="text-xs font-bold leading-tight sm:text-sm">
                {services.length === 0 ? "Add Service" : "Add Another"}
              </p>
              <p className="text-[10px] leading-tight text-white/80 sm:text-xs">
                Offer skills
              </p>
            </Link>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-gray-200 bg-white p-3 text-center">
            <p className="text-xs font-medium text-gray-700 sm:text-sm">
              Add Listing is locked until your account is verified
            </p>
          </div>
        )}

        {hasAnyListing && (
          <div className="mt-4">
            <ShareMyShopCard uid={user.uid} displayName={displayName} />
          </div>
        )}

        {/* ─── LISTINGS ─── */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[var(--nexora-text-primary)] sm:text-base">
              Your Listings
              <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                {services.length + products.length}
              </span>
            </h2>
          </div>

          {isFetching ? (
            <div className="space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />
              ))}
            </div>
          ) : !hasAnyListing ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
              <Store size={26} className="mx-auto mb-2 text-gray-300" />
              <p className="text-xs font-medium text-gray-500 sm:text-sm">No listings yet</p>
              <p className="mt-1 text-[10px] text-gray-400 sm:text-xs">
                Tap &quot;Add Product&quot; or &quot;Add Service&quot; above to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {services.map((s) => (
                <ListingRow
                  key={s.id}
                  kind="service"
                  id={s.id}
                  title={s.title}
                  subtitle={`${s.category} · ${s.location}`}
                  views={s.views || 0}
                  contacts={s.whatsappClicks || 0}
                  status={s.status}
                  isBoosted={isServiceBoosted(s)}
                  boostRequested={!!s.boostRequested}
                  discountActive={isServiceDiscountActive(s)}
                  discountPercent={s.discountPercent}
                  discountExpiresAt={s.discountExpiresAt}
                  ratingsEnabled={s.ratingsEnabled !== false}
                  now={now}
                  busy={busyId === s.id}
                  onToggle={() => handleToggleStatus("service", s.id)}
                  onDelete={() => handleDelete("service", s.id, s.title)}
                  onBoost={() => setBoostTarget({ kind: "service", id: s.id, title: s.title })}
                  onToggleRatings={() => handleToggleRatings("service", s.id, s.ratingsEnabled !== false)}
                />
              ))}
              {products.map((p) => (
                <ListingRow
                  key={p.id}
                  kind="product"
                  id={p.id}
                  title={p.name}
                  subtitle={`K${p.price.toLocaleString()} · ${p.location}`}
                  views={p.views || 0}
                  contacts={p.whatsappClicks || 0}
                  status={p.status}
                  isBoosted={isProductBoosted(p)}
                  boostRequested={!!p.boostRequested}
                  discountActive={isProductDiscountActive(p)}
                  discountPercent={p.discountPercent}
                  discountExpiresAt={p.discountExpiresAt}
                  ratingsEnabled={p.ratingsEnabled !== false}
                  now={now}
                  busy={busyId === p.id}
                  onToggle={() => handleToggleStatus("product", p.id)}
                  onDelete={() => handleDelete("product", p.id, p.name)}
                  onBoost={() => setBoostTarget({ kind: "product", id: p.id, title: p.name })}
                  onToggleRatings={() => handleToggleRatings("product", p.id, p.ratingsEnabled !== false)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {boostTarget && (
        <BoostListingModal
          listingId={boostTarget.id}
          listingTitle={boostTarget.title}
          listingType={boostTarget.kind}
          onClose={() => setBoostTarget(null)}
          onConfirm={handleBoostConfirm}
        />
      )}
    </main>
  );
}

// ────────────────────────────────────────────────
// STAT BOX — compact single-row grid cell
// ────────────────────────────────────────────────
function StatBox({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Eye;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-2 text-center shadow-sm sm:p-3">
      <Icon size={13} className="mx-auto mb-0.5 text-[var(--nexora-primary)] sm:hidden" />
      <Icon size={15} className="mx-auto mb-1 hidden text-[var(--nexora-primary)] sm:block" />
      <p className="text-sm font-bold leading-tight text-gray-900 sm:text-lg">{value}</p>
      <p className="text-[9px] font-medium text-gray-500 sm:text-[10px]">{label}</p>
    </div>
  );
}

// ────────────────────────────────────────────────
// LISTING ROW — compact with ratings toggle
// ────────────────────────────────────────────────
function ListingRow({
  kind, id, title, subtitle, views, contacts, status, isBoosted, boostRequested,
  discountActive, discountPercent, discountExpiresAt, ratingsEnabled, now, busy,
  onToggle, onDelete, onBoost, onToggleRatings,
}: {
  kind: "service" | "product";
  id: string;
  title: string;
  subtitle: string;
  views: number;
  contacts: number;
  status: string;
  isBoosted: boolean;
  boostRequested: boolean;
  discountActive: boolean;
  discountPercent?: number;
  discountExpiresAt?: number;
  ratingsEnabled: boolean;
  now: number;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onBoost: () => void;
  onToggleRatings: () => void;
}) {
  const isActive = status === "available";
  const KindIcon = kind === "service" ? Wrench : ShoppingBag;
  const editHref = `/dashboard/provider/edit-listing/${kind}/${id}`;
  const detailHref = `/dashboard/provider/listing/${kind}/${id}`;
  const discountRemaining =
    discountActive && discountExpiresAt
      ? formatDiscountRemaining(discountExpiresAt, now)
      : null;

  return (
    <div className={`overflow-hidden rounded-xl border bg-white shadow-sm ${isBoosted ? "border-amber-200" : "border-gray-100"}`}>
      <Link href={detailHref} className="block p-3 transition-colors hover:bg-gray-50/50">
        <div className="flex items-start gap-2.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              isBoosted ? "bg-amber-100 text-amber-600" : "bg-blue-50 text-[var(--nexora-primary)]"
            }`}
          >
            <KindIcon size={14} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="min-w-0 flex-1 truncate text-xs font-semibold text-gray-900 sm:text-sm">
                {title}
              </p>
              {isBoosted && (
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 text-white shadow-sm"
                  title="Boosted"
                >
                  <Zap size={9} fill="currentColor" />
                </span>
              )}
              {boostRequested && !isBoosted && (
                <span className="shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-[8px] font-bold text-blue-700">
                  PENDING
                </span>
              )}
            </div>

            <p className="mt-0.5 truncate text-[11px] text-gray-500 sm:text-xs">
              {subtitle}
            </p>

            {discountRemaining && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-red-100 bg-red-50 px-1.5 py-0.5 text-[9px] font-medium text-red-700">
                <Flame size={9} fill="currentColor" />
                {discountPercent}% OFF · {discountRemaining}
              </div>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-gray-500">
              <span className="inline-flex items-center gap-0.5">
                <Eye size={9} />
                {views}
              </span>
              <span className="inline-flex items-center gap-0.5">
                <MessageCircle size={9} />
                {contacts}
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-medium ${
                  isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                }`}
              >
                {status}
              </span>
            </div>
          </div>

          <ChevronRight
            size={14}
            className="mt-1 shrink-0 text-gray-300"
            aria-hidden="true"
          />
        </div>
      </Link>

      <div className="flex gap-1.5 overflow-x-auto border-t border-gray-100 px-2.5 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {!isBoosted && !boostRequested && (
          <button
            type="button"
            onClick={onBoost}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 px-2.5 py-1 text-[10px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Zap size={10} />
            Boost
          </button>
        )}

        <Link
          href={editHref}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50"
        >
          <Pencil size={10} />
          Edit
        </Link>

        <button
          type="button"
          onClick={onToggle}
          disabled={busy}
          className="shrink-0 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
        >
          {kind === "service"
            ? isActive ? "Inactive" : "Activate"
            : isActive ? "Sold" : "Restock"}
        </button>

        <button
          type="button"
          onClick={onToggleRatings}
          disabled={busy}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors disabled:opacity-50 ${
            ratingsEnabled
              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
              : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
          }`}
          title={ratingsEnabled ? "Reviews enabled — tap to hide" : "Reviews hidden — tap to enable"}
        >
          <Star
            size={10}
            className={ratingsEnabled ? "fill-amber-500 text-amber-500" : ""}
          />
          {ratingsEnabled ? "Reviews on" : "Reviews off"}
        </button>

        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-100 bg-red-50 px-2.5 py-1 text-[10px] font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
        >
          <Trash2 size={10} />
          Delete
        </button>
      </div>
    </div>
  );
}