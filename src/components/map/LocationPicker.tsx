// src/components/map/LocationPicker.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { LocateFixed, MapPin, AlertCircle } from "lucide-react";

// Fix default marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

interface LocationPickerProps {
  onLocationSelect: (lat: number, lng: number) => void;
  defaultCenter?: [number, number];
  initialPosition?: { lat: number; lng: number };
}

// Internal component: gives us access to the map instance + click handler
function MapController({
  onMapReady,
  onMapClick,
}: {
  onMapReady: (map: L.Map) => void;
  onMapClick: (latlng: L.LatLng) => void;
}) {
  const map = useMap();
  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);
  useMapEvents({
    click(e) {
      onMapClick(e.latlng);
    },
  });
  return null;
}

export function LocationPicker({
  onLocationSelect,
  defaultCenter = [-15.3925, 28.3322],
  initialPosition,
}: LocationPickerProps) {
  const [position, setPosition] = useState<L.LatLng | null>(
    initialPosition ? L.latLng(initialPosition.lat, initialPosition.lng) : null
  );
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const handleSetPosition = (latlng: L.LatLng) => {
    setPosition(latlng);
    setError(null);
    onLocationSelect(latlng.lat, latlng.lng);
  };

  const handleFindMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Your browser doesn't support location. Please tap the map instead.");
      return;
    }
    setIsLocating(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        handleSetPosition(L.latLng(lat, lng));
        mapRef.current?.flyTo([lat, lng], 17, { duration: 1.2 });
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError("Location access denied. Tap the map to pin your spot manually.");
        } else if (err.code === err.TIMEOUT) {
          setError("Location timed out. Try again or tap the map.");
        } else {
          setError("Couldn't get your location. Tap the map to pin manually.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const mapCenter: [number, number] = position
    ? [position.lat, position.lng]
    : initialPosition
    ? [initialPosition.lat, initialPosition.lng]
    : defaultCenter;

  return (
    <div className="space-y-2">
      <div className="relative h-[280px] w-full overflow-hidden rounded-xl border border-gray-200 shadow-sm z-0">
        <MapContainer
          center={mapCenter}
          zoom={position || initialPosition ? 16 : 14}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController
            onMapReady={(m) => {
              mapRef.current = m;
            }}
            onMapClick={handleSetPosition}
          />
          {position && <Marker position={position} />}
        </MapContainer>

        {/* Find My Location Button */}
        <button
          type="button"
          onClick={handleFindMyLocation}
          disabled={isLocating}
          className="absolute bottom-3 right-3 z-[400] flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-gray-800 shadow-lg border border-gray-200 transition-all hover:bg-gray-50 active:scale-95 disabled:opacity-70"
          aria-label="Find my current location"
        >
          <LocateFixed
            size={16}
            className={`text-[var(--nexora-primary)] ${isLocating ? "animate-spin" : ""}`}
          />
          {isLocating ? "Locating..." : "Find My Location"}
        </button>

        {/* Hint overlay — hidden once pinned */}
        {!position && !isLocating && (
          <div className="absolute top-2 left-2 z-[400] rounded-md bg-white/90 px-2 py-1 text-[10px] font-bold text-gray-700 shadow-sm backdrop-blur-sm pointer-events-none">
            Tap the map or use "Find My Location"
          </div>
        )}
      </div>

      {/* Status row */}
      {position ? (
        <p className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium">
          <MapPin size={12} />
          Pinned at {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
        </p>
      ) : error ? (
        <p className="flex items-start gap-1.5 text-[11px] text-red-600">
          <AlertCircle size={12} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-gray-400">
          Your pin will be shown to students on the Peza map.
        </p>
      )}
    </div>
  );
}