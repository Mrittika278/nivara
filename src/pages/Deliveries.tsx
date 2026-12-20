import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  PackageCheck,
  QrCode,
  Search,
  ShieldCheck,
  Truck,
  UserPlus,
  X,
} from "lucide-react";
import LiveOperationsMap from "../components/LiveOperationsMap";
import { pushNotification } from "../services/notifications";
import { storage } from "../services/storage";
import type {
  AssignmentStatus,
  DeliveryAssignment,
  EmergencyRequest,
  InventoryItem,
  Shelter,
  Volunteer,
} from "../types/domain";

const STATUS_BADGE: Record<AssignmentStatus, string> = {
  Assigned: "bg-[#fff0df] text-[#b47728]",
  "Picked Up": "bg-sky-100 text-sky-800",
  "In Transit": "bg-indigo-100 text-indigo-800",
  Delivered: "bg-[#e4f3e8] text-[#2c6b42]",
};

export default function Deliveries() {
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>(() =>
    storage.getAssignments()
  );
  const [volunteers, setVolunteers] = useState<Volunteer[]>(() =>
    storage.getVolunteers()
  );
  const [shelters] = useState<Shelter[]>(() => storage.getShelters());
  const [requests, setRequests] = useState<EmergencyRequest[]>(() =>
    storage.getRequests()
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    storage.getInventory()
  );

  const [statusFilter, setStatusFilter] = useState<"All" | AssignmentStatus>(
    "All"
  );
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<string | null>(null);

  // QR/OTP Verification Modal state
  const [verifyingDelivery, setVerifyingDelivery] =
    useState<DeliveryAssignment | null>(null);
  const [verificationInput, setVerificationInput] = useState("");
  const [verificationError, setVerificationError] = useState<string | null>(
    null
  );

  const shelterMap = new Map(shelters.map((s) => [s.id, s]));
  const volunteerMap = new Map(volunteers.map((v) => [v.id, v]));

  const filtered = assignments.filter((a) => {
    const shelter = shelterMap.get(a.shelterId);
    const volunteer = a.volunteerId ? volunteerMap.get(a.volunteerId) : null;
    const matchesStatus = statusFilter === "All" || a.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${a.itemName} ${a.pickupCentre} ${shelter?.name ?? ""} ${
        shelter?.city ?? ""
      } ${volunteer?.name ?? ""}`
        .toLowerCase()
        .includes(q);
    return matchesStatus && matchesSearch;
  });

  function handleAssignVolunteer(deliveryId: string, volunteerId: string) {
    const target = assignments.find((a) => a.id === deliveryId);
    const volunteer = volunteers.find((v) => v.id === volunteerId);
    if (!target || !volunteer) return;

    const updatedAssignments = assignments.map((a) =>
      a.id === deliveryId ? { ...a, volunteerId } : a
    );
    const updatedVolunteers = volunteers.map((v) =>
      v.id === volunteerId
        ? { ...v, availability: "On Delivery" as const }
        : v
    );

    setAssignments(updatedAssignments);
    setVolunteers(updatedVolunteers);
    storage.saveAssignments(updatedAssignments);
    storage.saveVolunteers(updatedVolunteers);

    const shelter = shelterMap.get(target.shelterId);
    pushNotification({
      audience: "Volunteer",
      title: "Delivery Assigned",
      message: `${volunteer.name}: assigned ${target.quantity} × ${
        target.itemName
      } (${target.pickupCentre} -> ${shelter?.name ?? "Shelter"}).`,
      severity: "info",
    });

    setBanner(`Assigned delivery to ${volunteer.name}.`);
  }

  function handleStatusAdvance(
    delivery: DeliveryAssignment,
    nextStatus: "Picked Up" | "In Transit"
  ) {
    const updated = assignments.map((a) =>
      a.id === delivery.id ? { ...a, status: nextStatus } : a
    );
    setAssignments(updated);
    storage.saveAssignments(updated);

    // Commit any matching active reservation once picked up
    if (nextStatus === "Picked Up") {
      const updatedRes = storage.getReservations().map((r) =>
        r.requestId === delivery.requestId &&
        r.inventoryItemId === delivery.inventoryItemId &&
        r.status === "Active"
          ? { ...r, status: "Committed" as const }
          : r
      );
      storage.saveReservations(updatedRes);
    }

    const shelter = shelterMap.get(delivery.shelterId);
    pushNotification({
      audience: "Shelter",
      title: `Delivery ${nextStatus}`,
      message: `${shelter?.name ?? "Shelter"}: ${delivery.quantity} × ${
        delivery.itemName
      } is now ${nextStatus.toLowerCase()}.`,
      severity: "info",
    });

    setBanner(`Delivery ${delivery.id} updated to ${nextStatus}.`);
  }

  function openVerifyModal(delivery: DeliveryAssignment) {
    setVerifyingDelivery(delivery);
    setVerificationInput("");
    setVerificationError(null);
  }

  function handleConfirmVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyingDelivery) return;

    const entered = verificationInput.trim();
    const isValidOtp = entered === verifyingDelivery.otpCode;
    const isValidQr =
      entered.toUpperCase() === verifyingDelivery.qrToken.toUpperCase();

    if (!isValidOtp && !isValidQr) {
      setVerificationError(
        "Invalid OTP or QR token. Check the 6-digit OTP or QR token on the handoff card."
      );
      return;
    }

    const now = new Date().toISOString();

    // 1. Mark delivery Delivered
    const updatedAssignments = assignments.map((a) =>
      a.id === verifyingDelivery.id
        ? { ...a, status: "Delivered" as const, deliveredAt: now }
        : a
    );

    // 2. Deduct inventory quantity and reservedQty
    const updatedInventory = inventory.map((item) => {
      if (item.id !== verifyingDelivery.inventoryItemId) return item;
      const newQty = Math.max(0, item.quantity - verifyingDelivery.quantity);
      const newReserved = Math.max(
        0,
        (item.reservedQty ?? 0) - verifyingDelivery.quantity
      );
      return { ...item, quantity: newQty, reservedQty: newReserved };
    });

    // 3. Increment shelter request fulfilledQty & status
    const updatedRequests = requests.map((req) => {
      if (req.id !== verifyingDelivery.requestId) return req;
      const newFulfilled = Math.min(
        req.requiredQty,
        req.fulfilledQty + verifyingDelivery.quantity
      );
      const newStatus =
        newFulfilled >= req.requiredQty
          ? ("Fulfilled" as const)
          : newFulfilled > 0
          ? ("Partially Fulfilled" as const)
          : ("Pending" as const);
      return {
        ...req,
        fulfilledQty: newFulfilled,
        status: req.status === "Cancelled" ? ("Cancelled" as const) : newStatus,
        updatedAt: now,
      };
    });

    // 4. Update volunteer completedDeliveries & availability
    let updatedVolunteers = volunteers;
    if (verifyingDelivery.volunteerId) {
      const hasOtherActive = updatedAssignments.some(
        (a) =>
          a.volunteerId === verifyingDelivery.volunteerId &&
          a.status !== "Delivered"
      );
      updatedVolunteers = volunteers.map((v) =>
        v.id === verifyingDelivery.volunteerId
          ? {
              ...v,
              completedDeliveries: v.completedDeliveries + 1,
              availability: hasOtherActive
                ? ("On Delivery" as const)
                : ("Available" as const),
            }
          : v
      );
    }

    setAssignments(updatedAssignments);
    setInventory(updatedInventory);
    setRequests(updatedRequests);
    setVolunteers(updatedVolunteers);

    storage.saveAssignments(updatedAssignments);
    storage.saveInventory(updatedInventory);
    storage.saveRequests(updatedRequests);
    storage.saveVolunteers(updatedVolunteers);

    const shelter = shelterMap.get(verifyingDelivery.shelterId);
    pushNotification({
      audience: "Shelter",
      title: "Delivery Confirmed",
      message: `${shelter?.name ?? "Shelter"} confirmed receipt of ${
        verifyingDelivery.quantity
      } × ${verifyingDelivery.itemName}.`,
      severity: "success",
    });
    pushNotification({
      audience: "Admin",
      title: "Delivery Completed & Stock Updated",
      message: `${verifyingDelivery.quantity} × ${
        verifyingDelivery.itemName
      } delivered to ${shelter?.name ?? "Shelter"} via OTP/QR verification.`,
      severity: "success",
    });

    setBanner(
      `Verified & completed delivery of ${verifyingDelivery.quantity} × ${
        verifyingDelivery.itemName
      } to ${shelter?.name ?? "Shelter"}. Inventory and shelter fulfilment updated.`
    );
    setVerifyingDelivery(null);
  }

  const assignedCount = assignments.filter(
    (a) => a.status === "Assigned"
  ).length;
  const transitCount = assignments.filter(
    (a) => a.status === "Picked Up" || a.status === "In Transit"
  ).length;
  const deliveredCount = assignments.filter(
    (a) => a.status === "Delivered"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="breadcrumb">Pages / Deliveries</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Delivery Management &amp; Verification
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Assign volunteers, track pickup-to-delivery status, and verify
            handoffs via 6-digit OTP or QR token.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "Delivered" ? "All" : "Delivered")
          }
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all shrink-0 ${
            statusFilter === "Delivered"
              ? "bg-[#123c30] text-white shadow-sm"
              : "bg-white border border-[#cfe0d5] text-[#1e6848] hover:bg-[#edf6f0]"
          }`}
        >
          <Clock size={15} />
          {statusFilter === "Delivered"
            ? "Showing Past Deliveries (Show All)"
            : `Past Deliveries (${deliveredCount})`}
        </button>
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
            <span>Total deliveries</span>
            <Truck size={18} />
          </div>
          <h2>{assignments.length}</h2>
          <small>All scheduled &amp; past runs</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Awaiting pickup</span>
            <Clock size={18} />
          </div>
          <h2>{assignedCount}</h2>
          <small>Assigned at collection centres</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Picked up / In transit</span>
            <MapPin size={18} />
          </div>
          <h2>{transitCount}</h2>
          <small>En route to shelters</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Verified delivered</span>
            <PackageCheck size={18} />
          </div>
          <h2>{deliveredCount}</h2>
          <small>OTP/QR confirmed handoffs</small>
        </div>
      </div>

      {/* Live Delivery Tracking Map */}
      <LiveOperationsMap
        height="360px"
        title="Real-Time Delivery Personnel & Route Tracker"
      />

      {/* Filters & Delivery List */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {(
              ["All", "Assigned", "Picked Up", "In Transit", "Delivered"] as const
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                  statusFilter === status
                    ? "bg-[#123c30] text-white"
                    : "bg-[#f6f8f7] text-[#4c6156] hover:bg-[#e8eeea]"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 border border-[#e3eae4] rounded-lg px-3 py-2 text-[#82948a]">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shelter, volunteer, item..."
              className="text-sm text-[#1e3029] outline-none w-52 bg-transparent"
            />
          </div>
        </div>

        <div className="space-y-3">
          {filtered.map((delivery) => {
            const shelter = shelterMap.get(delivery.shelterId);
            const volunteer = delivery.volunteerId
              ? volunteerMap.get(delivery.volunteerId)
              : null;

            return (
              <div
                key={delivery.id}
                className="rounded-xl border border-[#e3eae4] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm text-[#1e3029]">
                      {delivery.quantity} × {delivery.itemName}
                    </strong>
                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                        STATUS_BADGE[delivery.status]
                      }`}
                    >
                      {delivery.status}
                    </span>
                    <span className="text-[11px] text-[#7c8c83]">
                      OTP: <code className="font-semibold">{delivery.otpCode}</code>
                    </span>
                  </div>

                  <p className="text-xs text-[#566d60]">
                    Pickup: <strong>{delivery.pickupCentre}</strong> &rarr;
                    Shelter:{" "}
                    <strong>
                      {shelter?.name ?? "Unknown"} ({shelter?.city ?? "—"})
                    </strong>
                  </p>

                  <div className="flex items-center gap-2 text-xs text-[#6a7d72]">
                    <UserPlus size={13} className="text-[#1e6848]" />
                    <span>Volunteer:</span>
                    {delivery.status !== "Delivered" ? (
                      <select
                        value={delivery.volunteerId ?? ""}
                        onChange={(e) =>
                          handleAssignVolunteer(delivery.id, e.target.value)
                        }
                        className="text-xs border border-[#dfe7e1] rounded-md px-2 py-1 bg-white text-[#294536]"
                      >
                        <option value="" disabled>
                          Select volunteer...
                        </option>
                        {volunteers.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.city} · {v.availability})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <strong>{volunteer?.name ?? "Unassigned"}</strong>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {delivery.status === "Assigned" && (
                    <button
                      type="button"
                      onClick={() => handleStatusAdvance(delivery, "Picked Up")}
                      className="px-3.5 py-2 rounded-lg bg-[#123c30] hover:bg-[#0e2e25] text-white text-xs font-medium cursor-pointer"
                    >
                      Mark Picked Up
                    </button>
                  )}
                  {delivery.status === "Picked Up" && (
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusAdvance(delivery, "In Transit")
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#123c30] hover:bg-[#0e2e25] text-white text-xs font-medium cursor-pointer"
                    >
                      Mark In Transit
                    </button>
                  )}
                  {delivery.status === "In Transit" && (
                    <button
                      type="button"
                      onClick={() => openVerifyModal(delivery)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-medium cursor-pointer"
                    >
                      <ShieldCheck size={14} /> Verify QR / OTP
                    </button>
                  )}
                  {delivery.status === "Delivered" && delivery.deliveredAt && (
                    <span className="text-[11px] text-[#2c6b42] inline-flex items-center gap-1">
                      <CheckCircle2 size={14} /> Confirmed{" "}
                      {new Date(delivery.deliveredAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="text-center py-10 text-sm text-[#7c8c83] border border-dashed border-[#dfe7e1] rounded-xl">
              No deliveries match your filter.
            </div>
          )}
        </div>
      </div>

      {/* QR / OTP Verification Modal */}
      {verifyingDelivery && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleConfirmVerification}
            className="bg-white rounded-2xl border border-[#dfe7e1] max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#1e6848]">
                  Delivery Handoff Verification
                </span>
                <h3 className="text-lg font-bold text-[#1e3029]">
                  Verify QR Token or OTP
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyingDelivery(null)}
                className="text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-[#f8faf8] border border-[#e3eae4] rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6a7d72]">Delivery:</span>
                <strong>
                  {verifyingDelivery.quantity} × {verifyingDelivery.itemName}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6a7d72]">Destination:</span>
                <strong>
                  {shelterMap.get(verifyingDelivery.shelterId)?.name ?? "Shelter"}
                </strong>
              </div>
              <div className="pt-2 border-t border-[#e3eae4] flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[#6a7d72]">
                  <QrCode size={14} /> QR Token:
                </span>
                <code className="text-[11px] font-semibold text-[#1e3029]">
                  {verifyingDelivery.qrToken}
                </code>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[#6a7d72]">
                  <KeyRound size={14} /> 6-Digit OTP:
                </span>
                <code className="text-xs font-bold text-[#1e6848]">
                  {verifyingDelivery.otpCode}
                </code>
              </div>
            </div>

            {verificationError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {verificationError}
              </div>
            )}

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Enter 6-digit OTP or QR Token
              <input
                value={verificationInput}
                onChange={(e) => setVerificationInput(e.target.value)}
                placeholder="e.g. 482910 or BR-QR-..."
                autoFocus
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyingDelivery(null)}
                className="px-4 py-2 text-xs border border-[#dfe7e1] rounded-lg text-[#294536] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white font-medium cursor-pointer"
              >
                Confirm Delivery
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
