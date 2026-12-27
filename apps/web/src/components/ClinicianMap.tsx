"use client";

import { useEffect, useRef } from "react";
import type { ClinicianResult } from "@/lib/types";
import type LType from "leaflet";

interface ClinicianMapProps {
  centerLat: number;
  centerLon: number;
  clinicians: ClinicianResult[];
  selectedId: string | null;
  isUrgent: boolean;
  heightClass?: string;
  onSelect: (id: string) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function spreadCoLocatedCoords(
  clinicians: ClinicianResult[],
): Array<{ clinic: ClinicianResult; lat: number; lon: number }> {
  const buckets = new Map<string, number>();
  return clinicians.map((clinic) => {
    const key = `${clinic.lat.toFixed(4)}|${clinic.lon.toFixed(4)}`;
    const bucketIdx = buckets.get(key) ?? 0;
    buckets.set(key, bucketIdx + 1);
    if (bucketIdx === 0) {
      return { clinic, lat: clinic.lat, lon: clinic.lon };
    }
    const radiusDeg = 0.00032 * (1 + Math.floor((bucketIdx - 1) / 5) * 0.6);
    const angle = bucketIdx * 1.15;
    return {
      clinic,
      lat: clinic.lat + radiusDeg * Math.cos(angle),
      lon: clinic.lon + radiusDeg * Math.sin(angle),
    };
  });
}

export function ClinicianMap({
  centerLat,
  centerLon,
  clinicians,
  selectedId,
  isUrgent,
  heightClass = "h-[300px] lg:h-[440px]",
  onSelect,
}: ClinicianMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const markersRef = useRef<Map<string, LType.Marker>>(new Map());
  const layerGroupRef = useRef<LType.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const renderMarkers = (
    L: typeof LType,
    map: LType.Map,
    group: LType.LayerGroup,
  ) => {
    group.clearLayers();
    markersRef.current.clear();

    const spread = spreadCoLocatedCoords(clinicians);
    const boundsPoints: Array<[number, number]> = [[centerLat, centerLon]];
    spread.forEach(({ clinic, lat, lon }, idx) => {
      const badge = String(idx + 1).padStart(2, "0");
      const isSelected = selectedId === clinic.id;
      const icon = L.divIcon({
        className: "",
        html: `<div class="rehab-map-pin${isUrgent ? " rehab-map-pin--urgent" : ""}${
          isSelected ? " rehab-map-pin--selected" : ""
        }">${badge}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });
      const phoneLine = clinic.phone
        ? `<div style="margin-top:4px;font-family:var(--font-mono);font-weight:600">${escapeHtml(clinic.phone)}</div>`
        : "";
      const marker = L.marker([lat, lon], {
        icon,
        title: `${badge} ${clinic.name}`,
        zIndexOffset: isSelected ? 600 : idx * 10,
      })
        .bindPopup(
          `<div><strong>${badge}. ${escapeHtml(clinic.name)}</strong><div style="color:#4b5563;margin-top:2px">${escapeHtml(clinic.specialty)}</div><div style="margin-top:3px">${escapeHtml(clinic.address)}</div>${phoneLine}</div>`,
        )
        .addTo(group);
      marker.on("click", () => onSelectRef.current(clinic.id));
      markersRef.current.set(clinic.id, marker);
      boundsPoints.push([lat, lon]);
    });

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [30, 30], maxZoom: 15 });
    } else {
      map.setView([centerLat, centerLon], 13);
    }
    requestAnimationFrame(() => map.invalidateSize());
  };

  useEffect(() => {
    let active = true;
    let invalidateTimer: number | null = null;
    const node = containerRef.current;
    if (!node) return;

    void import("leaflet").then((mod) => {
      if (!active || !containerRef.current) return;
      const L = mod.default ?? mod;
      leafletRef.current = L;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLon],
        zoom: 13,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      layerGroupRef.current = group;
      mapRef.current = map;
      renderMarkers(L, map, group);
      invalidateTimer = window.setTimeout(() => map.invalidateSize(), 120);
    });

    return () => {
      active = false;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      markersRef.current.clear();
      layerGroupRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // Re-initialize only on mount/unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!L || !map || !group) return;
    renderMarkers(L, map, group);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerLat, centerLon, clinicians, isUrgent, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const map = mapRef.current;
    const marker = markersRef.current.get(selectedId);
    if (!map || !marker) return;
    map.panTo(marker.getLatLng(), { animate: true });
    marker.openPopup();
  }, [selectedId]);

  return (
    <div
      data-testid="clinician-map"
      className={`rehab-map relative z-0 isolate ${heightClass} w-full overflow-hidden rounded-[3px] border-[1.5px] bg-[var(--tray-bg)]`}
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Interactive nearby clinician map"
      />
    </div>
  );
}
