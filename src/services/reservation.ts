import type {
  DeliveryAssignment,
  InventoryReservation,
} from "../types/domain";
import { pushNotification } from "./notifications";
import { storage } from "./storage";

export interface ReserveRequestInput {
  inventoryItemId: number;
  requestId: string;
  shelterId: string;
  volunteerId: string | null;
  quantity: number;
  idempotencyKey: string;
  ttlMinutes?: number;
}

export interface ReserveResult {
  ok: boolean;
  idempotentHit?: boolean;
  reservation?: InventoryReservation;
  assignment?: DeliveryAssignment;
  error?: string;
}

/**
 * Releases expired Active reservations and returns freed quantities to unreserved inventory.
 */
export function sweepExpiredReservations(nowMs = Date.now()): number {
  const reservations = storage.getReservations();
  const inventory = storage.getInventory();
  let expiredCount = 0;

  const releasedByItem = new Map<number, number>();

  const updatedReservations = reservations.map((res) => {
    if (
      res.status === "Active" &&
      new Date(res.expiresAt).getTime() <= nowMs
    ) {
      expiredCount += 1;
      releasedByItem.set(
        res.inventoryItemId,
        (releasedByItem.get(res.inventoryItemId) ?? 0) + res.quantity
      );
      return { ...res, status: "Expired" as const };
    }
    return res;
  });

  if (expiredCount > 0) {
    const updatedInventory = inventory.map((item) => {
      const freed = releasedByItem.get(item.id) ?? 0;
      if (freed === 0) return item;
      return {
        ...item,
        reservedQty: Math.max(0, (item.reservedQty ?? 0) - freed),
      };
    });
    storage.saveReservations(updatedReservations);
    storage.saveInventory(updatedInventory);
  }

  return expiredCount;
}

/**
 * Atomically reserves inventory stock with idempotency and conflict guards.
 * Mirrors a DynamoDB TransactWriteItems + ConditionExpression operation.
 */
export function reserveInventoryAtomically(
  input: ReserveRequestInput
): ReserveResult {
  if (input.quantity <= 0 || !Number.isFinite(input.quantity)) {
    return { ok: false, error: "Reservation quantity must be greater than 0." };
  }

  // 1. Sweep expired holds before checking availability
  sweepExpiredReservations();

  const reservations = storage.getReservations();

  // 2. Idempotency check: return existing reservation for duplicate requests
  const existing = reservations.find(
    (r) =>
      r.idempotencyKey === input.idempotencyKey &&
      (r.status === "Active" || r.status === "Committed")
  );
  if (existing) {
    return { ok: true, idempotentHit: true, reservation: existing };
  }

  // 3. Read latest inventory & request state
  const inventory = storage.getInventory();
  const requests = storage.getRequests();
  const volunteers = storage.getVolunteers();
  const assignments = storage.getAssignments();

  const item = inventory.find((i) => i.id === input.inventoryItemId);
  if (!item) {
    return { ok: false, error: "Inventory record not found." };
  }

  const request = requests.find((r) => r.id === input.requestId);
  if (!request || request.status === "Cancelled" || request.status === "Fulfilled") {
    return {
      ok: false,
      error: "Target shelter request is no longer active.",
    };
  }

  // 4. Conflict-free stock & demand guards
  const unreservedStock = Math.max(0, item.quantity - (item.reservedQty ?? 0));
  if (input.quantity > unreservedStock) {
    return {
      ok: false,
      error: `Conflict: only ${unreservedStock} unreserved units remain for ${item.name}.`,
    };
  }

  const unmetDemand = Math.max(0, request.requiredQty - request.fulfilledQty);
  if (input.quantity > unmetDemand) {
    return {
      ok: false,
      error: `Demand conflict: shelter only needs ${unmetDemand} more units.`,
    };
  }

  // 5. Commit atomic reservation + assignment
  const now = new Date();
  const ttlMs = (input.ttlMinutes ?? 15) * 60 * 1000;
  const reservation: InventoryReservation = {
    id: `res-${crypto.randomUUID().slice(0, 8)}`,
    inventoryItemId: input.inventoryItemId,
    requestId: input.requestId,
    shelterId: input.shelterId,
    volunteerId: input.volunteerId,
    quantity: input.quantity,
    status: "Active",
    idempotencyKey: input.idempotencyKey,
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
    createdAt: now.toISOString(),
  };

  const otpCode = String(
    Math.floor(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
  );
  const assignmentId = `del-${crypto.randomUUID().slice(0, 8)}`;

  const assignment: DeliveryAssignment = {
    id: assignmentId,
    requestId: input.requestId,
    inventoryItemId: input.inventoryItemId,
    shelterId: input.shelterId,
    volunteerId: input.volunteerId,
    pickupCentre: item.centre,
    itemName: item.name,
    category: request.category,
    quantity: input.quantity,
    status: "Assigned",
    otpCode,
    qrToken: `BR-QR-${assignmentId.toUpperCase()}-${otpCode}`,
    createdAt: now.toISOString(),
  };

  const updatedInventory = inventory.map((i) =>
    i.id === item.id
      ? { ...i, reservedQty: (i.reservedQty ?? 0) + input.quantity }
      : i
  );

  storage.saveInventory(updatedInventory);
  storage.saveReservations([reservation, ...reservations]);
  storage.saveAssignments([assignment, ...assignments]);

  if (input.volunteerId) {
    const volunteer = volunteers.find((v) => v.id === input.volunteerId);
    const updatedVolunteers = volunteers.map((v) =>
      v.id === input.volunteerId
        ? { ...v, availability: "On Delivery" as const }
        : v
    );
    storage.saveVolunteers(updatedVolunteers);

    if (volunteer) {
      pushNotification({
        audience: "Volunteer",
        title: "New Pickup & Delivery Assigned",
        message: `${volunteer.name}: pick up ${input.quantity} × ${item.name} from ${item.centre}.`,
        severity: "info",
      });
    }
  }

  return { ok: true, idempotentHit: false, reservation, assignment };
}

/**
 * Releases an active reservation back to unreserved stock.
 */
export function releaseReservation(reservationId: string): boolean {
  const reservations = storage.getReservations();
  const target = reservations.find((r) => r.id === reservationId);
  if (!target || target.status !== "Active") return false;

  const updatedReservations = reservations.map((r) =>
    r.id === reservationId ? { ...r, status: "Released" as const } : r
  );
  const updatedInventory = storage.getInventory().map((item) =>
    item.id === target.inventoryItemId
      ? {
          ...item,
          reservedQty: Math.max(0, (item.reservedQty ?? 0) - target.quantity),
        }
      : item
  );

  storage.saveReservations(updatedReservations);
  storage.saveInventory(updatedInventory);
  return true;
}

/**
 * Marks an Active reservation as Committed once pickup/transit begins.
 */
export function commitReservation(reservationId: string): boolean {
  const reservations = storage.getReservations();
  const target = reservations.find((r) => r.id === reservationId);
  if (!target || target.status !== "Active") return false;

  const updatedReservations = reservations.map((r) =>
    r.id === reservationId ? { ...r, status: "Committed" as const } : r
  );
  storage.saveReservations(updatedReservations);
  return true;
}
