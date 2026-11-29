"use client";

// Responsive contract: full-width map, 256px tall on phones and 320px from sm.

import { useEffect, useRef } from "react";
import type { Map, Marker } from "leaflet";
import { Text } from "@astryxdesign/core/Text";

interface MapPickerProps {
  lat?: number;
  lng?: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}

export default function MapPicker({ lat, lng, onChange }: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // React StrictMode (dev) runs this effect twice: mount, cleanup, mount. The Leaflet import
    // is async, so the first run's import can resolve after its cleanup. `cancelled` stops that
    // stale run from calling L.map() on a container the second run initializes
    // ("Map container is already initialized").
    let cancelled = false;

    // Dynamically import Leaflet (no SSR)
    import("leaflet").then((L) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (cancelled || mapRef.current || (container as any)._leaflet_id) return;

      // Fix default marker icon paths broken by webpack
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const center: [number, number] = lat && lng ? [lat, lng] : [14.5995, 120.9842];
      const map = L.map(container).setView(center, lat && lng ? 14 : 6);
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      // Place initial marker if coords provided
      if (lat && lng) {
        markerRef.current = L.marker([lat, lng]).addTo(map);
      }

      // Click to place/move marker
      map.on("click", (e) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;
        if (markerRef.current) {
          markerRef.current.setLatLng([clickLat, clickLng]);
        } else {
          markerRef.current = L.marker([clickLat, clickLng]).addTo(map);
        }
        onChange({ lat: parseFloat(clickLat.toFixed(6)), lng: parseFloat(clickLng.toFixed(6)) });
      });
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-1.5">
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        crossOrigin={"anonymous" as any}
      />
      <div
        ref={containerRef}
        className="relative z-0 h-64 w-full overflow-hidden rounded-lg border border-border sm:h-80"
      />
      <Text type="supporting" color="secondary" display="block">
        Tap or click anywhere on the map to set the location.
      </Text>
    </div>
  );
}
