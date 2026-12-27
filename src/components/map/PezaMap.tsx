// src/components/map/PezaMap.tsx
"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Trash2 } from "lucide-react";
import Link from "next/link";
import type { Property } from "@/types/property";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";
import type { MapPoint } from "@/types/mapPoint";
import type { DirectoryUser } from "@/components/admin/types";
import { isServiceBoosted } from "@/types/service";
import { isProductBoosted } from "@/types/product";
import { isBoosted as isPropertyBoosted } from "@/lib/boostService";

// Fix default marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ─── Custom colored pin icons per type ───
function makePin(color: string, iconHtml: string) {
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:32px;height:42px;">
        <div style="
          position:absolute;left:0;top:0;width:32px;height:32px;
          background:${color};
          border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          box-shadow:0 2px 6px rgba(0,0,0,0.25);
          border:2px solid white;
        "></div>
        <div style="
          position:absolute;left:0;top:0;width:32px;height:32px;
          display:flex;align-items:center;justify-content:center;
          color:white;font-size:15px;line-height:1;
        ">${iconHtml}</div>
      </div>
    `,
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -36],
  });
}

const propertyIcon = makePin("#4A90D9", "🏠");
const serviceIcon = makePin("#0EA5E9", "🛠️");
const productIcon = makePin("#F97316", "🛒");
const landmarkIcon = makePin("#8B5CF6", "📍");
const providerIcon = makePin("#10B981", "💼");

const userIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;width:32px;height:32px;background:rgba(59,130,246,0.3);border-radius:50%;animation:peza-ping 1.5s ease-out infinite;"></div>
      <div style="width:16px;height:16px;background:#3B82F6;border:2px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
    </div>
    <style>
      @keyframes peza-ping {
        0% { transform: scale(0.8); opacity: 1; }
        100% { transform: scale(1.8); opacity: 0; }
      }
    </style>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

export type MapMarker =
  | { kind: "property"; data: Property }
  | { kind: "service"; data: Service }
  | { kind: "product"; data: Product }
  | { kind: "landmark"; data: MapPoint }
  | { kind: "provider"; data: DirectoryUser };

export type MapFilter =
  | "all"
  | "properties"
  | "services"
  | "products"
  | "landmarks"
  | "providers";

interface PezaMapProps {
  markers: MapMarker[];
  filter?: MapFilter;
  height?: string;
  defaultCenter?: [number, number];
  defaultZoom?: number;
  showUserLocation?: boolean;
  onAdminHide?: (marker: MapMarker) => void;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  }, [map, points]);
  return null;
}

function LocateButton({ onLocate }: { onLocate: (lat: number, lng: number) => void }) {
  const [busy, setBusy] = useState(false);
  const handleClick = () => {
    if (!navigator.geolocation) return;
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { onLocate(pos.coords.latitude, pos.coords.longitude); setBusy(false); },
      () => setBusy(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };
  return (
    <button onClick={handleClick} disabled={busy}
      className="absolute right-3 top-3 z-[1000] flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-gray-800 shadow-lg border border-gray-200 transition-colors hover:bg-gray-50 disabled:opacity-70">
      <LocateFixed size={16} className={`text-[var(--nexora-primary)] ${busy ? "animate-pulse" : ""}`} />
      <span>{busy ? "Locating..." : "Find My Location"}</span>
    </button>
  );
}

export function PezaMap({
  markers, filter = "all", height = "500px", defaultCenter = [-15.3875, 28.3228],
  defaultZoom = 12, showUserLocation = true, onAdminHide,
}: PezaMapProps) {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!showUserLocation) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, [showUserLocation]);

  const visible = useMemo(() => {
    return markers.filter((m) => {
      if (filter === "properties" && m.kind !== "property") return false;
      if (filter === "services" && m.kind !== "service") return false;
      if (filter === "products" && m.kind !== "product") return false;
      if (filter === "landmarks" && m.kind !== "landmark") return false;
      if (filter === "providers" && m.kind !== "provider") return false;

      const d: any = m.data;
      if (d.adminHidden) return false;
      if (m.kind === "service" && (d as Service).isOnline) return false;
      if (typeof d.latitude !== "number" || typeof d.longitude !== "number") return false;

      return true;
    });
  }, [markers, filter]);

  const points: [number, number][] = useMemo(() => {
    const pts: [number, number][] = visible.map((m) => [
      (m.data as any).latitude, (m.data as any).longitude,
    ]);
    if (userLocation) pts.push([userLocation.lat, userLocation.lng]);
    return pts;
  }, [visible, userLocation]);

  const center: [number, number] = useMemo(() => {
    if (visible.length > 0) {
      const first: any = visible[0].data;
      return [first.latitude, first.longitude];
    }
    return defaultCenter;
  }, [visible, defaultCenter]);

  return (
    <div
      className="relative isolate z-0 overflow-hidden rounded-2xl border border-gray-200 shadow-sm"
      style={{ height }}
    >
      {/* ⭐ Google-Maps-style permanent label for provider pins */}
      <style>{`
        .provider-label {
          background: #ffffff !important;
          border: 1px solid #e5e7eb !important;
          border-radius: 12px !important;
          padding: 3px 10px !important;
          font-size: 11px !important;
          font-weight: 700 !important;
          color: #111827 !important;
          box-shadow: 0 2px 6px rgba(0,0,0,0.12) !important;
          white-space: nowrap !important;
          pointer-events: none !important;
        }
        .provider-label::before {
          display: none !important;
        }
      `}</style>

      <MapContainer center={center} zoom={defaultZoom} style={{ height: "100%", width: "100%" }} scrollWheelZoom={true}
        ref={(map) => { if (map) mapRef.current = map; }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
            <Popup>📍 You are here</Popup>
          </Marker>
        )}

        {visible.map((m) => {
          const d: any = m.data;

          const boosted =
            m.kind === "property" ? isPropertyBoosted(d as Property)
              : m.kind === "service" ? isServiceBoosted(d as Service)
              : m.kind === "product" ? isProductBoosted(d as Product)
              : false;

          const icon =
            m.kind === "property" ? propertyIcon
              : m.kind === "service" ? serviceIcon
              : m.kind === "product" ? productIcon
              : m.kind === "provider" ? providerIcon
              : landmarkIcon;

          const title =
            m.kind === "property" ? (d as Property).title
              : m.kind === "service" ? (d as Service).title
              : m.kind === "product" ? (d as Product).name
              : m.kind === "provider" ? (d as DirectoryUser).businessName || (d as DirectoryUser).fullName
              : (d as MapPoint).name;

          const href =
            m.kind === "property" ? `/property/${d.id}`
              : m.kind === "service" ? `/services/${d.id}`
              : m.kind === "product" ? `/marketplace/${d.id}`
              : m.kind === "provider" ? `/provider/${d.uid}`
              : null;

          const priceLabel =
            m.kind === "property" ? `K${d.price.toLocaleString()}/${d.paymentPeriod === "termly" ? "term" : "mo"}`
              : m.kind === "service" ? d.priceType === "from" && d.priceFrom ? `From K${d.priceFrom.toLocaleString()}` : "Contact for price"
              : m.kind === "product" ? `K${d.price.toLocaleString()}`
              : m.kind === "provider" ? "Service Provider"
              : d.description || "Campus Landmark";

          // ⭐ Label for providers only
          const providerLabel =
            m.kind === "provider"
              ? ((d as DirectoryUser).businessName || (d as DirectoryUser).fullName || "Provider")
              : null;

          return (
            <Marker key={`${m.kind}-${d.id || d.uid}`} position={[d.latitude, d.longitude]} icon={icon}>
              {/* ⭐ Permanent label under provider pin */}
              {providerLabel && (
                <Tooltip
                  permanent
                  direction="bottom"
                  offset={[0, 8]}
                  className="provider-label"
                  opacity={1}
                >
                  {providerLabel}
                </Tooltip>
              )}

              <Popup>
                <div className="min-w-[180px]">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      {m.kind === "property" ? "Room" : m.kind === "service" ? "Service" : m.kind === "product" ? "Product" : m.kind === "provider" ? "Provider" : "Landmark"}
                    </span>
                    {boosted && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        ⚡
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-gray-900 leading-snug">
                    {title}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[var(--nexora-primary)]">
                    {priceLabel}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-500 truncate">
                    📍 {d.location || d.university || "On Campus"}
                  </p>

                  {href && (
                    <Link href={href} className="mt-2 inline-block w-full rounded-full bg-[var(--nexora-primary)] px-3 py-1.5 text-center text-xs font-semibold text-white hover:bg-[var(--nexora-primary-hover)]">
                      View Profile →
                    </Link>
                  )}

                  {onAdminHide && (
                    <div className="mt-2 border-t border-red-100 pt-2">
                      <button onClick={() => onAdminHide(m)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-full bg-red-50 py-1.5 text-xs font-bold text-red-600 transition-colors hover:bg-red-100">
                        <Trash2 size={12} /> Hide Listing
                      </button>
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {points.length > 0 && <FitBounds points={points} />}
        {showUserLocation && <LocateButton onLocate={(lat, lng) => { setUserLocation({ lat, lng }); if (mapRef.current) mapRef.current.flyTo([lat, lng], 15); }} />}
      </MapContainer>
    </div>
  );
}