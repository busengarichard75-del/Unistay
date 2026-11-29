// src/components/map/LocationPicker.tsx
"use client";

import { useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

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
}

function LocationMarker({ 
  position, 
  setPosition 
}: { 
  position: L.LatLng | null; 
  setPosition: (pos: L.LatLng) => void;
}) {
  useMapEvents({
    click(e) {
      setPosition(e.latlng);
    },
  });

  return position === null ? null : (
    <Marker position={position} />
  );
}

export function LocationPicker({ 
  onLocationSelect, 
  defaultCenter = [-15.3925, 28.3322] // Default to UNZA/Mukuba area
}: LocationPickerProps) {
  const [position, setPosition] = useState<L.LatLng | null>(null);

  const handleSetPosition = (pos: L.LatLng) => {
    setPosition(pos);
    onLocationSelect(pos.lat, pos.lng);
  };

  return (
    <div className="relative h-[250px] w-full overflow-hidden rounded-xl border border-gray-200 shadow-sm z-0">
      <MapContainer
        center={defaultCenter}
        zoom={14}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocationMarker position={position} setPosition={handleSetPosition} />
      </MapContainer>
      
      {/* Helper overlay */}
      <div className="absolute top-2 left-2 z-[400] rounded-md bg-white/90 px-2 py-1 text-[10px] font-bold text-gray-700 shadow-sm backdrop-blur-sm pointer-events-none">
        Tap the map to set your exact pin
      </div>
    </div>
  );
}