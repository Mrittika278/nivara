import type {
  ReallocationRecommendation,
  UrgencyLevel,
} from "../types/domain";
import { storage } from "./storage";

export interface UncommittedAdjustment {
  reservationId: string;
  shelterName: string;
  itemName: string;
  previousQty: number;
  newQty: number;
  action: "Released" | "Reduced";
  reason: string;
}

export interface ReallocationScanResult {
  uncommittedAdjustments: UncommittedAdjustment[];
  transitRecommendations: ReallocationRecommendation[];
}

const URGENCY_WEIGHT: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/**
 * Detects requirement changes, recalculates uncommitted (Active) reservations,
 * and recommends alternative destinations for In-Transit / Picked-Up deliveries
 * without silently modifying confirmed deliveries.
 */
export function runDynamicReallocationScan(): ReallocationScanResult {
  const requests = storage.getRequests();
  const shelters = storage.getShelters();
  const reservations = storage.getReservations();
  const assignments = storage.getAssignments();
  const inventory = storage.getInventory();

  const requestMap = new Map(requests.map((r) => [r.id, r]));
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));
  const itemMap = new Map(inventory.map((i) => [i.id, i]));

  const uncommittedAdjustments: UncommittedAdjustment[] = [];
  const freedStockByItem = new Map<number, number>();

  // 1. Recalculate uncommitted Active reservations if shelter requirements shrank or cancelled
  const updatedReservations = reservations.map((res) => {
    if (res.status !== "Active") return res;

    const req = requestMap.get(res.requestId);
    const shelter = shelterMap.get(res.shelterId);
    const item = itemMap.get(res.inventoryItemId);
    const shelterName = shelter?.name ?? "Unknown shelter";
    const itemName = item?.name ?? "Resource";

    if (!req || req.status === "Cancelled" || req.status === "Fulfilled") {
      freedStockByItem.set(
        res.inventoryItemId,
        (freedStockByItem.get(res.inventoryItemId) ?? 0) + res.quantity
      );
      uncommittedAdjustments.push({
        reservationId: res.id,
        shelterName,
        itemName,
        previousQty: res.quantity,
        newQty: 0,
        action: "Released",
        reason: !req
          ? "Target request no longer exists."
          : `Target request status changed to ${req.status}.`,
      });
      return { ...res, status: "Released" as const };
    }

    const unmet = Math.max(0, req.requiredQty - req.fulfilledQty);
    if (res.quantity > unmet) {
      const delta = res.quantity - unmet;
      freedStockByItem.set(
        res.inventoryItemId,
        (freedStockByItem.get(res.inventoryItemId) ?? 0) + delta
      );
      uncommittedAdjustments.push({
        reservationId: res.id,
        shelterName,
        itemName,
        previousQty: res.quantity,
        newQty: unmet,
        action: unmet === 0 ? "Released" : "Reduced",
        reason: `Shelter unmet demand decreased to ${unmet} units.`,
      });
      return unmet === 0
        ? { ...res, status: "Released" as const }
        : { ...res, quantity: unmet };
    }

    return res;
  });

  if (uncommittedAdjustments.length > 0) {
    const updatedInventory = inventory.map((item) => {
      const freed = freedStockByItem.get(item.id) ?? 0;
      if (freed === 0) return item;
      return {
        ...item,
        reservedQty: Math.max(0, (item.reservedQty ?? 0) - freed),
      };
    });
    storage.saveReservations(updatedReservations);
    storage.saveInventory(updatedInventory);
  }

  // 2. Recommend alternative destinations for resources already in transit (never mutate silently)
  const transitRecommendations: ReallocationRecommendation[] = [];

  const inTransitAssignments = assignments.filter(
    (a) => a.status === "In Transit" || a.status === "Picked Up"
  );

  for (const delivery of inTransitAssignments) {
    const currentReq = requestMap.get(delivery.requestId);
    const currentShelter = shelterMap.get(delivery.shelterId);
    const currentUrgencyWeight = currentReq
      ? URGENCY_WEIGHT[currentReq.urgency]
      : 0;

    const currentNeedsRedirect =
      !currentReq ||
      currentReq.status === "Cancelled" ||
      currentReq.status === "Fulfilled";

    // Look for a Critical / higher-priority unmet request of the same category
    const betterTarget = requests
      .filter(
        (r) =>
          r.id !== delivery.requestId &&
          r.status !== "Cancelled" &&
          r.status !== "Fulfilled" &&
          r.category === delivery.category &&
          r.requiredQty - r.fulfilledQty > 0 &&
          (currentNeedsRedirect ||
            URGENCY_WEIGHT[r.urgency] > currentUrgencyWeight)
      )
      .sort((a, b) => URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency])[0];

    if (!betterTarget) continue;

    const toShelter = shelterMap.get(betterTarget.shelterId);
    if (!toShelter) continue;

    const reason = currentNeedsRedirect
      ? `Original request for ${
          currentShelter?.name ?? "shelter"
        } is ${currentReq?.status ?? "closed"}; redirect ${
          delivery.quantity
        } units to ${toShelter.name} (${betterTarget.urgency}).`
      : `${toShelter.name} has a higher-priority ${betterTarget.urgency} request (${betterTarget.requiredQty - betterTarget.fulfilledQty} unmet) than ${currentShelter?.name ?? "current destination"} (${currentReq?.urgency ?? "Low"}).`;

    transitRecommendations.push({
      id: `realloc-${delivery.id}-${betterTarget.id}`,
      assignmentId: delivery.id,
      fromShelterId: delivery.shelterId,
      toShelterId: toShelter.id,
      toRequestId: betterTarget.id,
      itemName: delivery.itemName,
      quantity: delivery.quantity,
      reason,
      status: "Pending Review",
    });
  }

  return { uncommittedAdjustments, transitRecommendations };
}

/**
 * Explicitly applies an admin-approved in-transit destination redirect.
 */
export function approveTransitReallocation(
  rec: ReallocationRecommendation
): boolean {
  const assignments = storage.getAssignments();
  const target = assignments.find((a) => a.id === rec.assignmentId);
  if (!target) return false;

  const updated = assignments.map((a) =>
    a.id === rec.assignmentId
      ? { ...a, shelterId: rec.toShelterId, requestId: rec.toRequestId }
      : a
  );
  storage.saveAssignments(updated);
  return true;
}
