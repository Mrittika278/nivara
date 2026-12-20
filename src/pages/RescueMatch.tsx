import { useMemo, useState } from "react";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import LiveOperationsMap from "../components/LiveOperationsMap";
import { generateRescueMatches } from "../services/rescueMatch";
import { reserveInventoryAtomically } from "../services/reservation";
import { storage } from "../services/storage";
import type {
  EmergencyRequest,
  InventoryItem,
  Shelter,
  UrgencyLevel,
  Volunteer,
} from "../types/domain";

const URGENCY_BADGE: Record<UrgencyLevel, string> = {
  Critical: "bg-red-100 text-red-700",
  High: "bg-amber-100 text-amber-800",
  Medium: "bg-sky-100 text-sky-800",
  Low: "bg-emerald-100 text-emerald-800",
};

export default function RescueMatch() {
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    storage.getInventory()
  );
  const [requests] = useState<EmergencyRequest[]>(() => storage.getRequests());
  const [shelters] = useState<Shelter[]>(() => storage.getShelters());
  const [volunteers, setVolunteers] = useState<Volunteer[]>(() =>
    storage.getVolunteers()
  );

  const [urgencyFilter, setUrgencyFilter] = useState<"All" | UrgencyLevel>("All");
  const [previewRoute, setPreviewRoute] = useState<{
    fromCentre: string;
    toShelterId: string;
  } | null>(null);
  const [customQuantities, setCustomQuantities] = useState<Record<string, number>>(
    {}
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const recommendations = useMemo(
    () => generateRescueMatches(inventory, requests, shelters, volunteers),
    [inventory, requests, shelters, volunteers]
  );

  const filteredMatches = recommendations.filter(
    (m) => urgencyFilter === "All" || m.request.urgency === urgencyFilter
  );

  const totalUnmetDemand = requests
    .filter((r) => r.status !== "Cancelled" && r.status !== "Fulfilled")
    .reduce((sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty), 0);

  const totalAvailableStock = inventory.reduce(
    (sum, item) => sum + Math.max(0, item.quantity - (item.reservedQty ?? 0)),
    0
  );

  const totalRecommendedUnits = recommendations.reduce(
    (sum, m) => sum + m.recommendedQty,
    0
  );

  function getSelectedQty(matchId: string, defaultQty: number, maxQty: number) {
    const val = customQuantities[matchId] ?? defaultQty;
    return Math.max(1, Math.min(val, maxQty));
  }

  function handleAllocate(matchId: string) {
    const match = recommendations.find((m) => m.id === matchId);
    if (!match) return;

    const maxAllowed = Math.min(match.availableStock, match.unmetDemand);
    const qty = getSelectedQty(match.id, match.recommendedQty, maxAllowed);

    const idempotencyKey = `idem-${match.request.id}-${match.inventoryItem.id}-${qty}`;
    const result = reserveInventoryAtomically({
      inventoryItemId: match.inventoryItem.id,
      requestId: match.request.id,
      shelterId: match.shelter.id,
      volunteerId: match.suggestedVolunteer?.id ?? null,
      quantity: qty,
      idempotencyKey,
      ttlMinutes: 15,
    });

    if (!result.ok) {
      setFeedback(result.error ?? "Reservation failed due to conflict.");
      setInventory(storage.getInventory());
      return;
    }

    setInventory(storage.getInventory());
    setVolunteers(storage.getVolunteers());

    if (result.idempotentHit) {
      setFeedback(
        `Idempotent guard: allocation already reserved under key ${idempotencyKey}.`
      );
      return;
    }

    setFeedback(
      `Atomically reserved ${qty} × ${match.inventoryItem.name} from ${match.inventoryItem.centre} for ${match.shelter.name} (15m TTL${
        match.suggestedVolunteer
          ? `, assigned to ${match.suggestedVolunteer.name}`
          : ""
      }).`
    );
  }

  function refreshData() {
    setInventory(storage.getInventory());
    setVolunteers(storage.getVolunteers());
    setFeedback(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="breadcrumb">Pages / RescueMatch</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            RescueMatch — Smart Resource Allocation
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Prioritizes shelter requests by urgency, unmet demand, deadline,
            and collection-centre feasibility without over-allocating stock.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshData}
          className="inline-flex items-center gap-2 border border-[#dfe7e1] bg-white hover:bg-[#f6f8f7] text-[#1e3029] text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer"
        >
          <RefreshCw size={15} /> Recalculate matches
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 bg-[#e4f3e8] border border-[#b9dfc4] text-[#1e6848] rounded-xl px-4 py-3 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={16} /> {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-top">
            <span>Available stock</span>
            <Package size={18} />
          </div>
          <h2>{totalAvailableStock.toLocaleString("en-IN")}</h2>
          <small>Unreserved units across centres</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Unmet demand</span>
            <BrainCircuit size={18} />
          </div>
          <h2>{totalUnmetDemand.toLocaleString("en-IN")}</h2>
          <small>Pending shelter requirements</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Match proposals</span>
            <Sparkles size={18} />
          </div>
          <h2>{recommendations.length}</h2>
          <small>Ranked centre-to-shelter pairs</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Allocatable now</span>
            <ShieldCheck size={18} />
          </div>
          <h2>{totalRecommendedUnits.toLocaleString("en-IN")}</h2>
          <small>Capped within stock &amp; demand</small>
        </div>
      </div>

      {/* RescueMatch Route Map */}
      <LiveOperationsMap
        height="320px"
        title="RescueMatch Allocation & Route Preview Map"
        highlightRoute={previewRoute}
        focusShelterId={previewRoute?.toShelterId ?? null}
      />

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1e3029]">
              Recommended Allocations
            </h3>
            <p className="text-xs text-[#7c8c83]">
              Sorted by composite RescueMatch score (max 100 pts).
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(["All", "Critical", "High", "Medium", "Low"] as const).map(
              (u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUrgencyFilter(u)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    urgencyFilter === u
                      ? "bg-[#123c30] text-white"
                      : "bg-[#f6f8f7] text-[#4c6156] hover:bg-[#e8eeea]"
                  }`}
                >
                  {u}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-3">
          {filteredMatches.map((match) => {
            const maxAllowed = Math.min(match.availableStock, match.unmetDemand);
            const selectedQty = getSelectedQty(
              match.id,
              match.recommendedQty,
              maxAllowed
            );

            return (
              <div
                key={match.id}
                onMouseEnter={() =>
                  setPreviewRoute({
                    fromCentre: match.inventoryItem.centre,
                    toShelterId: match.shelter.id,
                  })
                }
                className="rounded-xl border border-[#e3eae4] p-4 hover:border-[#1e6848] transition-colors space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold bg-[#123c30] text-white px-2.5 py-0.5 rounded-full">
                        Score {match.score.total}/100
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                          URGENCY_BADGE[match.request.urgency]
                        }`}
                      >
                        {match.request.urgency}
                      </span>
                      <span className="text-xs text-[#6a7d72]">
                        Deadline: <strong>{match.request.deadline}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-bold text-[#1e3029] flex-wrap pt-1">
                      <span>{match.inventoryItem.centre}</span>
                      <ArrowRight size={15} className="text-[#1e6848]" />
                      <span>
                        {match.shelter.name} ({match.shelter.city})
                      </span>
                    </div>

                    <p className="text-xs text-[#566d60]">
                      Item: <strong>{match.inventoryItem.name}</strong> (
                      {match.availableStock} available) &rarr; Requested:{" "}
                      <strong>{match.request.itemName}</strong> (
                      {match.unmetDemand} unmet)
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <label className="flex items-center gap-2 text-xs text-[#294536]">
                      <span>Allocate qty:</span>
                      <input
                        type="number"
                        min={1}
                        max={maxAllowed}
                        value={selectedQty}
                        onChange={(e) =>
                          setCustomQuantities({
                            ...customQuantities,
                            [match.id]: Number(e.target.value),
                          })
                        }
                        className="w-20 px-2.5 py-1.5 border border-[#dfe7e1] rounded-lg text-sm font-semibold text-center"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleAllocate(match.id)}
                      className="inline-flex items-center gap-1.5 bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-medium px-4 py-2 rounded-lg cursor-pointer"
                    >
                      <Truck size={14} /> Reserve &amp; Allocate
                    </button>
                  </div>
                </div>

                {/* Score breakdown & rationale */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#f1f4f2] text-[11px] text-[#6a7d72]">
                  <div className="flex flex-wrap gap-2">
                    <span className="bg-[#f6f8f7] px-2 py-0.5 rounded">
                      Urgency: {match.score.urgency}/35
                    </span>
                    <span className="bg-[#f6f8f7] px-2 py-0.5 rounded">
                      Deadline: {match.score.deadline}/25
                    </span>
                    <span className="bg-[#f6f8f7] px-2 py-0.5 rounded">
                      Feasibility: {match.score.feasibility}/25
                    </span>
                    <span className="bg-[#f6f8f7] px-2 py-0.5 rounded">
                      Demand: {match.score.demand}/15
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[#4a6054]">
                    <MapPin size={12} className="text-[#1e6848] shrink-0" />
                    <span>{match.rationale.join(" · ")}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredMatches.length === 0 && (
            <div className="text-center py-10 text-sm text-[#7c8c83] border border-dashed border-[#dfe7e1] rounded-xl">
              No matching inventory-to-shelter allocations available for the
              selected filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
