import { useState } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  ShieldAlert,
  Unlock,
  XCircle,
} from "lucide-react";
import {
  approveTransitReallocation,
  runDynamicReallocationScan,
  type ReallocationScanResult,
} from "../services/reallocation";
import {
  commitReservation,
  releaseReservation,
  sweepExpiredReservations,
} from "../services/reservation";
import { storage } from "../services/storage";
import type {
  InventoryReservation,
  ReallocationRecommendation,
  ReservationStatus,
} from "../types/domain";

const STATUS_BADGE: Record<ReservationStatus, string> = {
  Active: "bg-[#fff0df] text-[#b47728]",
  Committed: "bg-[#e4f3e8] text-[#2c6b42]",
  Expired: "bg-red-100 text-red-700",
  Released: "bg-[#f1f3f2] text-[#6b7871]",
};

export default function Reservations() {
  const [reservations, setReservations] = useState<InventoryReservation[]>(() =>
    storage.getReservations()
  );
  const [inventory, setInventory] = useState(() => storage.getInventory());
  const [shelters] = useState(() => storage.getShelters());
  const [volunteers] = useState(() => storage.getVolunteers());

  const [scanResult, setScanResult] = useState<ReallocationScanResult | null>(
    () => runDynamicReallocationScan()
  );
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<string | null>(null);
  const [demoLog, setDemoLog] = useState<Array<{
    actor: string;
    status: "SUCCESS" | "CONFLICT" | "IDEMPOTENT";
    code: number;
    detail: string;
    key: string;
  }> | null>(null);
  const [demoStock, setDemoStock] = useState({ total: 100, reserved: 0 });

  const itemMap = new Map(inventory.map((i) => [i.id, i]));
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));
  const volunteerMap = new Map(volunteers.map((v) => [v.id, v]));

  function reloadState() {
    setReservations(storage.getReservations());
    setInventory(storage.getInventory());
  }

  function handleSweepExpired() {
    const count = sweepExpiredReservations();
    reloadState();
    setBanner(
      count > 0
        ? `Swept ${count} expired reservation(s) and returned stock to available inventory.`
        : "No expired reservations found."
    );
  }

  function handleRelease(id: string) {
    if (releaseReservation(id)) {
      reloadState();
      setBanner("Reservation released and stock returned to unreserved pool.");
    }
  }

  function handleCommit(id: string) {
    if (commitReservation(id)) {
      reloadState();
      setBanner("Reservation committed for pickup/transit.");
    }
  }

  function handleScanReallocation() {
    const result = runDynamicReallocationScan();
    setScanResult(result);
    setDismissedIds(new Set());
    reloadState();
    setBanner(
      `Reallocation scan complete: ${result.uncommittedAdjustments.length} uncommitted hold adjustment(s), ${result.transitRecommendations.length} in-transit recommendation(s).`
    );
  }

  function handleApproveRedirect(rec: ReallocationRecommendation) {
    if (approveTransitReallocation(rec)) {
      setDismissedIds((prev) => new Set(prev).add(rec.id));
      const toShelter = shelterMap.get(rec.toShelterId);
      setBanner(
        `Approved in-transit redirect of ${rec.quantity} × ${rec.itemName} to ${
          toShelter?.name ?? "selected shelter"
        }.`
      );
    }
  }

  function handleDismissRedirect(id: string) {
    setDismissedIds((prev) => new Set(prev).add(id));
  }

  function runConcurrencyDemo() {
    // Isolated atomic lock pool simulating DynamoDB ConditionExpression + TransactWriteItems
    const pool = { total: 100, reserved: 0, keys: new Map<string, number>() };
    const claim = (actor: string, qty: number, key: string) => {
      if (pool.keys.has(key)) {
        return {
          actor,
          status: "IDEMPOTENT" as const,
          code: 200,
          detail: `Idempotent replay: ${pool.keys.get(key)} units already reserved (no double deduction).`,
          key,
        };
      }
      const available = pool.total - pool.reserved;
      if (qty > available) {
        return {
          actor,
          status: "CONFLICT" as const,
          code: 409,
          detail: `Rejected: requested ${qty}, only ${available} unreserved units remain.`,
          key,
        };
      }
      pool.reserved += qty;
      pool.keys.set(key, qty);
      return {
        actor,
        status: "SUCCESS" as const,
        code: 201,
        detail: `Atomically reserved ${qty} blankets (${pool.total - pool.reserved} left, 15m TTL).`,
        key,
      };
    };

    const resA = claim("Volunteer A (70 blankets)", 70, "idem-demo-vol-a-70");
    const resB = claim("Volunteer B (70 blankets)", 70, "idem-demo-vol-b-70");
    const replayA = claim("Volunteer A (Retry / Duplicate)", 70, "idem-demo-vol-a-70");
    setDemoStock({ total: pool.total, reserved: pool.reserved });
    setDemoLog([resA, resB, replayA]);
  }

  const activeCount = reservations.filter((r) => r.status === "Active").length;
  const committedCount = reservations.filter(
    (r) => r.status === "Committed"
  ).length;
  const expiredOrReleasedCount = reservations.filter(
    (r) => r.status === "Expired" || r.status === "Released"
  ).length;
  const totalReservedUnits = reservations
    .filter((r) => r.status === "Active" || r.status === "Committed")
    .reduce((sum, r) => sum + r.quantity, 0);

  const visibleTransitRecs =
    scanResult?.transitRecommendations.filter((r) => !dismissedIds.has(r.id)) ??
    [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="breadcrumb">
            Pages / Reservations &amp; Reallocation
          </span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Stock Reservations &amp; Dynamic Reallocation
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Conflict-free atomic stock holds with TTL expiry, idempotency keys,
            and safe in-transit reallocation recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSweepExpired}
            className="inline-flex items-center gap-1.5 border border-[#dfe7e1] bg-white hover:bg-[#f6f8f7] text-[#294536] text-xs font-medium px-3.5 py-2.5 rounded-lg cursor-pointer"
          >
            <Clock size={15} /> Sweep expired holds
          </button>
          <button
            type="button"
            onClick={handleScanReallocation}
            className="inline-flex items-center gap-1.5 bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-medium px-4 py-2.5 rounded-lg cursor-pointer"
          >
            <RefreshCw size={15} /> Scan requirement changes
          </button>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between gap-3 bg-[#e4f3e8] border border-[#b9dfc4] text-[#1e6848] rounded-xl px-4 py-3 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={16} /> {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-top">
            <span>Active holds</span>
            <Lock size={18} />
          </div>
          <h2>{activeCount}</h2>
          <small>Uncommitted stock locks (15m TTL)</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Committed holds</span>
            <CheckCircle2 size={18} />
          </div>
          <h2>{committedCount}</h2>
          <small>Picked up / in-transit stock</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Reserved units</span>
            <ArrowRightLeft size={18} />
          </div>
          <h2>{totalReservedUnits}</h2>
          <small>Protected from double-claiming</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Expired / Released</span>
            <Unlock size={18} />
          </div>
          <h2>{expiredOrReleasedCount}</h2>
          <small>Returned to available pool</small>
        </div>
      </div>

      {/* Interactive 70 vs 70 Conflict-Free Sync Demo */}
      <div className="bg-white rounded-2xl border border-[#dfe7e1] p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1e6848]">
              Movie-Ticket Style Atomic Locking Demo
            </span>
            <h3 className="text-base font-bold text-[#1e3029]">
              70 vs 70 Simultaneous Claim Test (Stock = 100 Blankets)
            </h3>
            <p className="text-xs text-[#6a7d72]">
              Verifies that two volunteers cannot claim the same collection
              centre stock, and duplicate retries are deduplicated by
              idempotency keys.
            </p>
          </div>
          <button
            type="button"
            onClick={runConcurrencyDemo}
            className="inline-flex items-center gap-1.5 bg-[#123c30] hover:bg-[#1b5443] text-white text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer shrink-0"
          >
            <Lock size={14} /> Run 70 vs 70 Demo
          </button>
        </div>

        {demoLog && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2 text-center text-xs bg-[#f8faf8] border border-[#e3eae4] rounded-xl p-3">
              <div>
                <span className="text-[#6a7d72] block">Total</span>
                <strong className="text-base text-[#1e3029]">{demoStock.total}</strong>
              </div>
              <div>
                <span className="text-[#6a7d72] block">Reserved</span>
                <strong className="text-base text-[#1e6848]">{demoStock.reserved}</strong>
              </div>
              <div>
                <span className="text-[#6a7d72] block">Available</span>
                <strong className="text-base text-sky-700">{demoStock.total - demoStock.reserved}</strong>
              </div>
            </div>

            {demoLog.map((entry, idx) => (
              <div
                key={`${entry.actor}-${idx}`}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  entry.status === "SUCCESS"
                    ? "bg-[#e4f3e8] border-[#b9dfc4] text-[#1e6848]"
                    : entry.status === "CONFLICT"
                    ? "bg-red-50 border-red-200 text-red-800"
                    : "bg-sky-50 border-sky-200 text-sky-800"
                }`}
              >
                <div>
                  <strong>{entry.actor}</strong>
                  <p className="text-[11px]">{entry.detail}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <code className="text-[10px] bg-white/70 px-2 py-0.5 rounded">
                    {entry.key}
                  </code>
                  <span className="font-bold">HTTP {entry.code}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4-Bucket Inventory Stock Breakdown */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
        <div>
          <h3 className="text-base font-bold text-[#1e3029]">
            Independent Stock Quantities (Available / Reserved / Picked Up / Delivered)
          </h3>
          <p className="text-xs text-[#7c8c83]">
            Live breakdown preventing over-allocation across collection centres.
          </p>
        </div>
        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>ITEM</th>
                <th>CENTRE</th>
                <th>TOTAL</th>
                <th>AVAILABLE</th>
                <th>RESERVED</th>
                <th>PICKED UP</th>
                <th>DELIVERED</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => {
                const reserved = item.reservedQty ?? 0;
                const pickedUp = item.pickedUpQty ?? 0;
                const delivered = item.deliveredQty ?? 0;
                const available = Math.max(0, item.quantity - reserved - pickedUp);
                return (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.centre}</td>
                    <td>{item.quantity}</td>
                    <td><strong className="text-[#1e6848]">{available}</strong></td>
                    <td>{reserved}</td>
                    <td>{pickedUp}</td>
                    <td>{delivered}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Reallocation Section */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#1e3029]">
              Dynamic Reallocation Advisor
            </h3>
            <p className="text-xs text-[#7c8c83]">
              Uncommitted holds adjust automatically when demand drops;
              in-transit deliveries require explicit admin approval before
              redirecting.
            </p>
          </div>
          <ShieldAlert size={20} className="text-[#1e6848]" />
        </div>

        {scanResult && scanResult.uncommittedAdjustments.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#566d60]">
              Uncommitted Hold Adjustments
            </h4>
            {scanResult.uncommittedAdjustments.map((adj) => (
              <div
                key={adj.reservationId}
                className="flex items-center justify-between gap-3 bg-[#f8faf8] border border-[#e3eae4] rounded-lg px-3.5 py-2.5 text-xs"
              >
                <div>
                  <strong>
                    {adj.itemName} ({adj.shelterName})
                  </strong>
                  <p className="text-[#6a7d72]">{adj.reason}</p>
                </div>
                <span className="font-semibold text-[#1e6848]">
                  {adj.action}: {adj.previousQty} &rarr; {adj.newQty}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#566d60]">
            In-Transit Redirect Recommendations ({visibleTransitRecs.length})
          </h4>
          {visibleTransitRecs.length === 0 ? (
            <div className="text-xs text-[#7c8c83] bg-[#f8faf8] border border-dashed border-[#dfe7e1] rounded-xl p-5 text-center">
              No in-transit deliveries currently require redirection.
            </div>
          ) : (
            visibleTransitRecs.map((rec) => {
              const fromShelter = shelterMap.get(rec.fromShelterId);
              const toShelter = shelterMap.get(rec.toShelterId);
              return (
                <div
                  key={rec.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 rounded-xl p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#1e3029]">
                      <AlertCircle size={15} className="text-amber-700" />
                      <span>
                        Redirect {rec.quantity} × {rec.itemName}:{" "}
                        {fromShelter?.name ?? "Current"} &rarr;{" "}
                        {toShelter?.name ?? "Target"}
                      </span>
                    </div>
                    <p className="text-xs text-[#566d60]">{rec.reason}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDismissRedirect(rec.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#dfe7e1] bg-white text-xs text-[#566d60] cursor-pointer"
                    >
                      <XCircle size={13} /> Keep current
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveRedirect(rec)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-medium cursor-pointer"
                    >
                      <CheckCircle2 size={13} /> Approve redirect
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Reservations Table */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#1e3029]">
            Inventory Reservation Ledger
          </h3>
          <p className="text-xs text-[#7c8c83]">
            Create reservations from RescueMatch to test atomic locking,
            idempotency, and TTL expiry.
          </p>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>ITEM &amp; CENTRE</th>
                <th>SHELTER</th>
                <th>VOLUNTEER</th>
                <th>QTY</th>
                <th>IDEMPOTENCY KEY</th>
                <th>EXPIRES AT</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((res) => {
                const item = itemMap.get(res.inventoryItemId);
                const shelter = shelterMap.get(res.shelterId);
                const volunteer = res.volunteerId
                  ? volunteerMap.get(res.volunteerId)
                  : null;

                return (
                  <tr key={res.id}>
                    <td>
                      <strong className="block text-xs">
                        {item?.name ?? `Item #${res.inventoryItemId}`}
                      </strong>
                      <span className="text-[11px] text-[#7c8c83]">
                        {item?.centre ?? "—"}
                      </span>
                    </td>
                    <td>{shelter?.name ?? "Unknown"}</td>
                    <td>{volunteer?.name ?? "Unassigned"}</td>
                    <td>
                      <strong>{res.quantity}</strong>
                    </td>
                    <td>
                      <code className="text-[10px] bg-[#f6f8f7] px-2 py-0.5 rounded">
                        {res.idempotencyKey}
                      </code>
                    </td>
                    <td className="text-xs text-[#566d60]">
                      {new Date(res.expiresAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td>
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                          STATUS_BADGE[res.status]
                        }`}
                      >
                        {res.status}
                      </span>
                    </td>
                    <td>
                      {res.status === "Active" ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCommit(res.id)}
                            className="text-[11px] font-medium text-[#1e6848] hover:underline cursor-pointer"
                          >
                            Commit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRelease(res.id)}
                            className="text-[11px] font-medium text-[#c45b52] hover:underline cursor-pointer"
                          >
                            Release
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#9ba8a0]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {reservations.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-[#7c8c83] py-8">
                    No inventory reservations yet. Use RescueMatch to reserve
                    and allocate stock.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
