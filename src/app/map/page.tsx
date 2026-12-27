// src/app/map/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import type { MapMarker, MapFilter } from "@/components/map/PezaMap";
import { getMapPoints, deleteMapPoint } from "@/services/mapPointService";
import type { Property } from "@/types/property";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";
import type { MapPoint } from "@/types/mapPoint";
import type { DirectoryUser } from "@/components/admin/types";
import { Home, Wrench, ShoppingBag, Layers, Navigation, MapPin, Briefcase } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { hideProperty } from "@/services/adminActionsService";
import { hideListingAdmin } from "@/services/adminPowerService";
import { getDocs, query, collection, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toast } from "sonner";

const PezaMap = dynamic(
  () => import("@/components/map/PezaMap").then((mod) => mod.PezaMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="animate-pulse rounded-2xl bg-gray-200"
        style={{ height: "min(70vh, 700px)" }}
      />
    ),
  }
);

const FILTERS: { id: MapFilter; label: string; icon: typeof Layers }[] = [
  { id: "all", label: "All", icon: Layers },
  { id: "properties", label: "Rooms", icon: Home },
  { id: "providers", label: "Providers", icon: Briefcase },
  { id: "services", label: "Services", icon: Wrench },
  { id: "products", label: "Products", icon: ShoppingBag },
  { id: "landmarks", label: "Landmarks", icon: MapPin },
];

/** Convert any coordinate to a finite number, or return null. */
function toCoord(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Never let one failing fetch zero out the whole map. */
async function safe<T>(fn: () => Promise<T>, fallback: T, label: string): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[map] ${label} failed:`, err);
    return fallback;
  }
}

export default function MapPage() {
  const { user } = useAuth();
  const isAdmin = isAdminEmail(user?.email);

  const [properties, setProperties] = useState<Property[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [landmarks, setLandmarks] = useState<MapPoint[]>([]);
  const [providers, setProviders] = useState<DirectoryUser[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [filter, setFilter] = useState<MapFilter>("all");

  useEffect(() => {
    const load = async () => {
      setIsFetching(true);

      // 1. Direct collection reads — no orderBy (which drops docs missing createdAt),
      //    no composite index needed.
      const [propSnap, svcSnap, prodSnap, providerSnap, points] = await Promise.all([
        safe(() => getDocs(collection(db, "properties")), null, "properties"),
        safe(() => getDocs(collection(db, "services")), null, "services"),
        safe(() => getDocs(collection(db, "products")), null, "products"),
        // Single-field query (role) — automatic index. Filter verificationStatus in JS below.
        safe(
          () =>
            getDocs(
              query(collection(db, "users"), where("role", "==", "service_provider"))
            ),
          null,
          "providers"
        ),
        safe(() => getMapPoints(), [] as MapPoint[], "mapPoints"),
      ]);

      const props = (propSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() } as Property))
        .filter(
          (p) =>
            p.isActive !== false &&
            !p.adminHidden &&
            (!p.verificationStatus || p.verificationStatus === "approved")
        );

      const svcs = (svcSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() } as Service))
        .filter((s) => !s.adminHidden);

      const prods = (prodSnap?.docs || [])
        .map((d) => ({ id: d.id, ...d.data() } as Product))
        .filter((p) => !p.adminHidden);

      const provs = (providerSnap?.docs || [])
        .map((d) => ({ uid: d.id, ...d.data() } as DirectoryUser))
        .filter(
          (u: any) =>
            (!u.verificationStatus || u.verificationStatus === "approved") &&
            toCoord(u.latitude) !== null &&
            toCoord(u.longitude) !== null
        );

      setProperties(props);
      setServices(svcs);
      setProducts(prods);
      setProviders(provs);
      setLandmarks(Array.isArray(points) ? points : []);
      setIsFetching(false);
    };

    load();
  }, []);

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];

    properties.forEach((p) => {
      const lat = toCoord((p as any).latitude);
      const lng = toCoord((p as any).longitude);
      if (lat !== null && lng !== null) {
        list.push({ kind: "property", data: { ...(p as any), latitude: lat, longitude: lng } });
      }
    });

    services.forEach((s) => {
      if ((s as any).isOnline) return;
      const lat = toCoord((s as any).latitude);
      const lng = toCoord((s as any).longitude);
      if (lat !== null && lng !== null) {
        list.push({ kind: "service", data: { ...(s as any), latitude: lat, longitude: lng } });
      }
    });

    products.forEach((p) => {
      const lat = toCoord((p as any).latitude);
      const lng = toCoord((p as any).longitude);
      if (lat !== null && lng !== null) {
        list.push({ kind: "product", data: { ...(p as any), latitude: lat, longitude: lng } });
      }
    });

    landmarks.forEach((l) => {
      const lat = toCoord((l as any).latitude);
      const lng = toCoord((l as any).longitude);
      if (lat !== null && lng !== null) {
        list.push({ kind: "landmark", data: { ...(l as any), latitude: lat, longitude: lng } });
      }
    });

    providers.forEach((pr) => {
      const lat = toCoord((pr as any).latitude);
      const lng = toCoord((pr as any).longitude);
      if (lat !== null && lng !== null) {
        list.push({ kind: "provider", data: { ...(pr as any), latitude: lat, longitude: lng } });
      }
    });

    return list;
  }, [properties, services, products, landmarks, providers]);

  const counts = useMemo(() => {
    let room = 0, svc = 0, prod = 0, landmark = 0, provider = 0;
    markers.forEach((m) => {
      if (m.kind === "property") room++;
      else if (m.kind === "service") svc++;
      else if (m.kind === "product") prod++;
      else if (m.kind === "landmark") landmark++;
      else if (m.kind === "provider") provider++;
    });
    return { room, svc, prod, landmark, provider, total: markers.length };
  }, [markers]);

  const handleAdminHide = async (marker: MapMarker) => {
    if (!user) return;

    const reason = window.prompt("Reason for hiding this listing from the map (shown to the owner):");
    if (!reason) return;

    const ctx = { adminId: user.uid, adminEmail: user.email };

    try {
      if (marker.kind === "property") {
        await hideProperty(ctx, marker.data.id, marker.data.title, marker.data.ownerId, reason);
        setProperties((prev) => prev.filter((p) => p.id !== marker.data.id));
      } else if (marker.kind === "service") {
        await hideListingAdmin(ctx, "service", marker.data.id, marker.data.title, reason);
        setServices((prev) => prev.filter((s) => s.id !== marker.data.id));
      } else if (marker.kind === "product") {
        await hideListingAdmin(ctx, "product", marker.data.id, marker.data.name, reason);
        setProducts((prev) => prev.filter((p) => p.id !== marker.data.id));
      } else if (marker.kind === "landmark") {
        await deleteMapPoint(marker.data.id);
        setLandmarks((prev) => prev.filter((l) => l.id !== marker.data.id));
      } else if (marker.kind === "provider") {
        setProviders((prev) => prev.filter((pr) => pr.uid !== (marker.data as any).uid));
        toast.info("Provider removed from map view. Use Admin Panel to suspend.");
      }
      toast.success("Listing removed from the map.");
    } catch (err) {
      toast.error("Failed to hide listing.");
      console.error(err);
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
      <Navbar />

      <div className="container-wide py-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[var(--nexora-navy)]">
              🗺️ Peza Map
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Everything near you — rooms, services, and products on one map.
            </p>
          </div>
          {isAdmin && (
            <div className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700 border border-red-200">
              Admin Mode Active
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const Icon = f.icon;
            const active = filter === f.id;
            const count =
              f.id === "all"
                ? counts.total
                : f.id === "properties"
                ? counts.room
                : f.id === "services"
                ? counts.svc
                : f.id === "products"
                ? counts.prod
                : f.id === "landmarks"
                ? counts.landmark
                : counts.provider;

            return (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--nexora-primary)] text-white"
                    : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                }`}
              >
                <Icon size={12} />
                {f.label}
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-white/20" : "bg-gray-100"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Map */}
        {isFetching ? (
          <div
            className="animate-pulse rounded-2xl bg-gray-200"
            style={{ height: "600px" }}
          />
        ) : markers.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[var(--nexora-primary)]">
              <Layers size={28} />
            </div>
            <p className="text-sm font-medium text-gray-800">
              No locations to show yet
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Listings with a map location will appear here.
            </p>
          </div>
        ) : (
          <PezaMap
            key={markers.length}
            markers={markers}
            filter={filter}
            height="min(70vh, 700px)"
            showUserLocation={true}
            onAdminHide={isAdmin ? handleAdminHide : undefined}
          />
        )}

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#4A90D9]"></span>
            Rooms
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#10B981]"></span>
            Providers
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#0EA5E9]"></span>
            Services
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#F97316]"></span>
            Products
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#8B5CF6]"></span>
            Landmarks
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#3B82F6] border-2 border-white shadow"></span>
            You
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-gray-400">
            <Navigation size={11} />
            Tap a pin to preview · Tap &quot;Find my location&quot; to center on you
          </span>
        </div>
      </div>

      <Footer />
    </main>
  );
}