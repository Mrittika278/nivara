import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  Info,
  Layers,
  MapPin,
  Navigation,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  haversineKm,
  interpolateRoute,
  resolveCentreCoords,
  resolveCityCoords,
  resolveShelterCoords,
  resolveVolunteerCoords,
} from "../services/geo";
import { storage } from "../services/storage";
import type { GeoPoint, UrgencyLevel } from "../types/domain";

interface LiveOperationsMapProps {
  height?: string;
  focusShelterId?: string | null;
  highlightRoute?: { fromCentre: string; toShelterId: string } | null;
  onSelectShelter?: (shelterId: string) => void;
  title?: string;
  compact?: boolean;
}

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 3,
  High: 2,
  Medium: 1,
  Low: 0,
};

const MANUAL_LOCATIONS = [
  "All",
  "Coimbatore",
  "Tiruppur",
  "Erode",
  "Salem",
  "Madurai",
];

function createPinIcon(html: string, size: [number, number] = [34, 34]) {
  return L.divIcon({
    className: "br-map-marker",
    html,
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] / 2],
    popupAnchor: [0, -size[1] / 2],
  });
}

function formatTimestamp(iso?: string): string {
  if (!iso) return "Timestamp unavailable (demo sample)";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Timestamp unavailable";
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LiveOperationsMap({
  height = "430px",
  focusShelterId = null,
  highlightRoute = null,
  onSelectShelter,
  title = "Nearby Discovery Map",
  compact = false,
}: LiveOperationsMapProps) {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const [cityFilter, setCityFilter] = useState<string>("All");
  const [userLocation, setUserLocation] = useState<{
    coords: GeoPoint;
    source: "browser-gps" | "manual";
    label: string;
  } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  // Role-relevant default visible layers
  const [layers, setLayers] = useState(() => ({
    centres: true,
    shelters: true,
    volunteers: user?.role !== "Donor",
    urgentRequests: true,
    routes: user?.role !== "Donor",
  }));

  const inventory = storage.getInventory();
  const shelters = storage.getShelters();
  const requests = storage.getRequests();
  const volunteers = storage.getVolunteers();
  const assignments = storage.getAssignments();

  const activeDeliveries = useMemo(
    () => assignments.filter((a) => a.status !== "Delivered"),
    [assignments]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [11.12, 77.32],
      zoom: 9,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Render markers & routes whenever filters/layers/data change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngTuple[] = [];
    const matchesCity = (text: string) =>
      cityFilter === "All" ||
      text.toLowerCase().includes(cityFilter.toLowerCase());

    const distanceTag = (target: GeoPoint) => {
      if (!userLocation) return "";
      const km = haversineKm(userLocation.coords, target).toFixed(1);
      return `<div style="font-size:10px;color:#1e6848;margin-top:3px;font-weight:600">~${km} km from ${userLocation.label}</div>`;
    };

    // User location marker (explicit browser GPS or manual fallback)
    if (userLocation) {
      boundsPoints.push([userLocation.coords.lat, userLocation.coords.lng]);
      const icon = createPinIcon(
        `<div class="br-pin" style="background:#0f172a;color:#fff;width:30px;height:30px;font-size:13px">
          <span>📍</span>
        </div>`,
        [30, 30]
      );
      L.marker([userLocation.coords.lat, userLocation.coords.lng], {
        icon,
        zIndexOffset: 1000,
      })
        .bindPopup(
          `<div style="font-family:'DM Sans',sans-serif;min-width:170px">
            <div style="font-size:10px;font-weight:700;color:#0f172a;text-transform:uppercase">${
              userLocation.source === "browser-gps"
                ? "Browser Geolocation"
                : "Manual Location Fallback"
            }</div>
            <div style="font-size:12px;font-weight:700;margin:2px 0">${
              userLocation.label
            }</div>
            <div style="font-size:10px;color:#64748b">${userLocation.coords.lat.toFixed(
              4
            )}, ${userLocation.coords.lng.toFixed(4)}</div>
          </div>`
        )
        .addTo(group);
    }

    // 1. Collection Centres
    if (layers.centres) {
      const centres = Array.from(
        inventory.reduce((acc, item) => {
          const prev = acc.get(item.centre) ?? {
            total: 0,
            reserved: 0,
            categories: new Set<string>(),
          };
          prev.categories.add(item.category);
          acc.set(item.centre, {
            total: prev.total + item.quantity,
            reserved: prev.reserved + (item.reservedQty ?? 0),
            categories: prev.categories,
          });
          return acc;
        }, new Map<string, { total: number; reserved: number; categories: Set<string> }>())
      );

      for (const [centreName, stats] of centres) {
        if (!matchesCity(centreName)) continue;
        const coords = resolveCentreCoords(centreName);
        boundsPoints.push([coords.lat, coords.lng]);
        const available = Math.max(0, stats.total - stats.reserved);

        const icon = createPinIcon(
          `<div class="br-pin br-pin-centre" title="${centreName}"><span>📦</span></div>`
        );

        L.marker([coords.lat, coords.lng], { icon })
          .bindPopup(
            `<div style="font-family:'DM Sans',sans-serif;min-width:190px">
              <div style="font-size:10px;font-weight:700;color:#1e6848;text-transform:uppercase">Collection Centre</div>
              <div style="font-size:13px;font-weight:700;color:#1e3029;margin:2px 0">${centreName}</div>
              <div style="font-size:11px;color:#566d60">Available: <strong>${available}</strong> · Reserved: <strong>${stats.reserved}</strong></div>
              <div style="font-size:10px;color:#6a7d72;margin-top:2px">Items: ${Array.from(
                stats.categories
              ).join(", ")}</div>
              <div style="font-size:9px;color:#94a3b8;margin-top:4px">Sample coordinates (not live GPS)</div>
              ${distanceTag(coords)}
            </div>`
          )
          .addTo(group);
      }
    }

    // 2. Shelters & Urgent Requests
    const shelterMap = new Map(shelters.map((s) => [s.id, s]));
    for (const shelter of shelters) {
      if (!matchesCity(shelter.city) && !matchesCity(shelter.name)) continue;

      const shelterReqs = requests.filter(
        (r) =>
          r.shelterId === shelter.id &&
          r.status !== "Cancelled" &&
          r.status !== "Fulfilled"
      );
      const pendingUnits = shelterReqs.reduce(
        (sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty),
        0
      );
      const topUrgency = shelterReqs.reduce<UrgencyLevel | null>(
        (best, r) =>
          !best || URGENCY_RANK[r.urgency] > URGENCY_RANK[best]
            ? r.urgency
            : best,
        null
      );

      const isUrgent = topUrgency === "Critical" || topUrgency === "High";
      if (!layers.shelters && !(layers.urgentRequests && isUrgent)) continue;

      const coords = resolveShelterCoords(shelter);
      boundsPoints.push([coords.lat, coords.lng]);

      const pinClass =
        topUrgency === "Critical"
          ? "br-pin-shelter-critical"
          : topUrgency === "High"
          ? "br-pin-shelter-high"
          : "br-pin-shelter";

      const icon = createPinIcon(
        `<div class="br-pin ${pinClass}">
          ${
            topUrgency === "Critical" && layers.urgentRequests
              ? '<span class="br-pulse-ring"></span>'
              : ""
          }
          <span>${topUrgency === "Critical" ? "⚠️" : "🏠"}</span>
        </div>`
      );

      const reqSummary =
        shelterReqs.length > 0
          ? shelterReqs
              .map(
                (r) =>
                  `${r.requiredQty - r.fulfilledQty} × ${r.itemName} (${r.urgency})`
              )
              .join("<br/>")
          : "No pending requests";

      const marker = L.marker([coords.lat, coords.lng], { icon }).bindPopup(
        `<div style="font-family:'DM Sans',sans-serif;min-width:205px">
          <div style="font-size:10px;font-weight:700;color:${
            topUrgency === "Critical" ? "#dc2626" : "#1e6848"
          };text-transform:uppercase">${
          topUrgency ? `${topUrgency} Priority Request` : shelter.status
        }</div>
          <div style="font-size:13px;font-weight:700;color:#1e3029;margin:2px 0">${
            shelter.name
          }</div>
          <div style="font-size:11px;color:#566d60">${shelter.city} · Occupancy ${
          shelter.currentOccupancy
        }/${shelter.capacity}</div>
          <div style="font-size:11px;color:#1e3029;margin-top:4px">Pending (${pendingUnits}):<br/>${reqSummary}</div>
          <div style="font-size:9px;color:#94a3b8;margin-top:4px">Sample coordinates (not live GPS)</div>
          ${distanceTag(coords)}
        </div>`
      );

      if (onSelectShelter) {
        marker.on("click", () => onSelectShelter(shelter.id));
      }
      marker.addTo(group);
    }

    // 3. Available & Offline Volunteers (Last Reported Location + Timestamp)
    if (layers.volunteers) {
      for (const vol of volunteers) {
        if (!matchesCity(vol.city) && !matchesCity(vol.name)) continue;
        const coords = resolveVolunteerCoords(vol);
        boundsPoints.push([coords.lat, coords.lng]);

        const isAvail = vol.availability === "Available";
        const icon = createPinIcon(
          `<div class="br-pin ${
            isAvail ? "br-pin-volunteer" : "br-pin-volunteer-offline"
          }"><span>🛵</span></div>`,
          [30, 30]
        );

        L.marker([coords.lat, coords.lng], { icon })
          .bindPopup(
            `<div style="font-family:'DM Sans',sans-serif;min-width:195px">
              <div style="font-size:10px;font-weight:700;color:${
                isAvail ? "#0284c7" : "#64748b"
              };text-transform:uppercase">${vol.availability} · Last Reported</div>
              <div style="font-size:13px;font-weight:700;color:#1e3029;margin:2px 0">${
                vol.name
              }</div>
              <div style="font-size:11px;color:#566d60">${vol.city} · ${
              vol.vehicleType
            }</div>
              <div style="font-size:10px;color:#475569;margin-top:3px">Updated: <strong>${formatTimestamp(
                vol.lastLocationUpdatedAt
              )}</strong></div>
              <div style="font-size:9px;color:#94a3b8;margin-top:2px">Demo snapshot · not live GPS stream</div>
              ${distanceTag(coords)}
            </div>`
          )
          .addTo(group);
      }
    }

    // 4. Active Delivery Routes (Last Reported / Static Route View)
    if (layers.routes) {
      const volMap = new Map(volunteers.map((v) => [v.id, v]));

      for (const del of activeDeliveries) {
        const shelter = shelterMap.get(del.shelterId);
        if (!shelter) continue;
        if (!matchesCity(del.pickupCentre) && !matchesCity(shelter.city))
          continue;

        const from = resolveCentreCoords(del.pickupCentre);
        const to = resolveShelterCoords(shelter);
        boundsPoints.push([from.lat, from.lng], [to.lat, to.lng]);

        const pts: L.LatLngTuple[] = [];
        for (let i = 0; i <= 16; i += 1) {
          const p = interpolateRoute(from, to, i / 16);
          pts.push([p.lat, p.lng]);
        }

        L.polyline(pts, {
          color: del.status === "In Transit" ? "#0284c7" : "#1e6848",
          weight: 3,
          opacity: 0.8,
          dashArray: "8, 6",
        }).addTo(group);

        const vol = del.volunteerId ? volMap.get(del.volunteerId) : null;
        const midProgress =
          del.status === "In Transit" ? 0.55 : del.status === "Picked Up" ? 0.25 : 0.08;
        const mid = interpolateRoute(from, to, midProgress);
        const distanceKm = haversineKm(from, to).toFixed(1);

        const icon = createPinIcon(
          `<div class="br-pin br-pin-courier" style="width:34px;height:34px;font-size:15px"><span>🚚</span></div>`,
          [34, 34]
        );

        L.marker([mid.lat, mid.lng], { icon, zIndexOffset: 800 })
          .bindPopup(
            `<div style="font-family:'DM Sans',sans-serif;min-width:205px">
              <div style="font-size:10px;font-weight:700;color:#0284c7;text-transform:uppercase">Active Route · ${
                del.status
              }</div>
              <div style="font-size:13px;font-weight:700;color:#1e3029;margin:2px 0">${
                vol?.name ?? "Unassigned Job"
              }</div>
              <div style="font-size:11px;color:#566d60">${del.quantity} × ${
              del.itemName
            } (${distanceKm} km)</div>
              <div style="font-size:11px;color:#566d60">${
                del.pickupCentre
              } &rarr; ${shelter.name}</div>
              <div style="font-size:10px;color:#475569;margin-top:3px">Last update: ${formatTimestamp(
                vol?.lastLocationUpdatedAt ?? del.createdAt
              )}</div>
              <div style="font-size:9px;color:#94a3b8;margin-top:2px">Estimated route position · not live GPS</div>
            </div>`
          )
          .addTo(group);
      }

      if (highlightRoute) {
        const shelter = shelterMap.get(highlightRoute.toShelterId);
        if (shelter) {
          const from = resolveCentreCoords(highlightRoute.fromCentre);
          const to = resolveShelterCoords(shelter);
          const previewPts: L.LatLngTuple[] = [];
          for (let i = 0; i <= 16; i += 1) {
            const p = interpolateRoute(from, to, i / 16);
            previewPts.push([p.lat, p.lng]);
          }
          L.polyline(previewPts, {
            color: "#f59e0b",
            weight: 4,
            opacity: 0.95,
          }).addTo(group);
        }
      }
    }

    if (boundsPoints.length > 0 && !focusShelterId) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 12 });
    }
  }, [
    inventory,
    shelters,
    requests,
    volunteers,
    activeDeliveries,
    layers,
    cityFilter,
    userLocation,
    highlightRoute,
    focusShelterId,
    onSelectShelter,
  ]);

  useEffect(() => {
    if (!focusShelterId || !mapRef.current) return;
    const shelter = shelters.find((s) => s.id === focusShelterId);
    if (!shelter) return;
    const coords = resolveShelterCoords(shelter);
    mapRef.current.flyTo([coords.lat, coords.lng], 13, { duration: 0.7 });
  }, [focusShelterId, shelters]);

  function handleRequestGeolocation() {
    if (!navigator.geolocation) {
      setGeoStatus(
        "Browser geolocation is unavailable. Use the manual city selector."
      );
      return;
    }
    setGeoStatus("Requesting browser location permission...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation({
          coords,
          source: "browser-gps",
          label: "Your Device",
        });
        setGeoStatus("Showing your consented browser location.");
        mapRef.current?.flyTo([coords.lat, coords.lng], 12, { duration: 0.6 });
      },
      () => {
        setGeoStatus(
          "Location permission declined. Using manual city fallback."
        );
      },
      { timeout: 6000 }
    );
  }

  function handleManualCitySelect(city: string) {
    setCityFilter(city);
    if (city === "All") {
      setUserLocation(null);
      setGeoStatus(null);
      return;
    }
    const coords = resolveCityCoords(city);
    setUserLocation({ coords, source: "manual", label: city });
    setGeoStatus(`Manual location set to ${city}.`);
  }

  return (
    <div className="bg-white rounded-2xl border border-[#dfe7e1] shadow-sm overflow-hidden">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b border-[#edf2ef] bg-gradient-to-r from-[#f8fbf9] to-white">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
            <Info size={11} /> Last Reported / Demo Snapshot
          </span>
          <h3 className="text-sm font-bold text-[#1e3029]">{title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cityFilter}
            onChange={(e) => handleManualCitySelect(e.target.value)}
            aria-label="Filter by location"
            className="text-xs border border-[#dfe7e1] rounded-lg px-2.5 py-1.5 bg-white text-[#294536]"
          >
            {MANUAL_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc === "All" ? "All Locations" : loc}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRequestGeolocation}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#dfe7e1] bg-white hover:bg-[#edf5f0] text-[#1e6848] cursor-pointer"
            title="Share your location (browser permission required)"
          >
            <Navigation size={12} /> Use My Location
          </button>

          <button
            type="button"
            onClick={() => {
              const pts: L.LatLngTuple[] = shelters.map((s) => {
                const c = resolveShelterCoords(s);
                return [c.lat, c.lng];
              });
              if (pts.length > 0) {
                mapRef.current?.fitBounds(pts, { padding: [36, 36], maxZoom: 12 });
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#dfe7e1] bg-white hover:bg-[#f6f8f7] text-[#1e3029] cursor-pointer"
            title="Fit all visible markers"
          >
            <Crosshair size={12} /> Fit
          </button>
        </div>
      </div>

      {geoStatus && (
        <div className="px-5 py-1.5 text-[11px] bg-[#f4f8f5] border-b border-[#edf2ef] text-[#4a6054] flex items-center gap-1.5">
          <MapPin size={12} className="text-[#1e6848]" /> {geoStatus}
        </div>
      )}

      {/* Map Canvas + Floating Legend */}
      <div className="relative" style={{ height }}>
        <div ref={containerRef} className="w-full h-full z-0" />

        {!compact && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-[400] bg-white/95 backdrop-blur-md border border-[#dfe7e1] rounded-xl px-3 py-2 shadow-md flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#294536]">
              <Layers size={12} /> Layers:
            </span>
            {(
              [
                { key: "centres", label: "📦 Centres", color: "text-emerald-800" },
                { key: "shelters", label: "🏠 Shelters", color: "text-teal-800" },
                { key: "urgentRequests", label: "⚠️ Urgent", color: "text-red-700" },
                { key: "volunteers", label: "🛵 Volunteers", color: "text-sky-700" },
                { key: "routes", label: "🚚 Routes", color: "text-indigo-700" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setLayers((prev) => ({
                    ...prev,
                    [item.key]: !prev[item.key],
                  }))
                }
                className={`px-2 py-0.5 rounded-full font-medium cursor-pointer transition-all ${
                  layers[item.key]
                    ? `bg-[#eef5f0] ${item.color} ring-1 ring-[#c9ddd0]`
                    : "bg-gray-100 text-gray-400 line-through"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
