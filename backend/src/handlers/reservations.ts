import {
  GetCommand,
  ScanCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { getCaller, hasAnyRole } from "../lib/auth.js";
import {
  badRequest,
  conflict,
  created,
  ddb,
  forbidden,
  ok,
  serverError,
  unauthorized,
} from "../lib/dynamo.js";

const RESERVATIONS_TABLE = process.env.RESERVATIONS_TABLE!;
const INVENTORY_TABLE = process.env.INVENTORY_TABLE!;

interface ApiEvent {
  requestContext: {
    http: { method: string; path: string };
    authorizer?: { jwt?: { claims?: Record<string, string | string[] | undefined> } };
  };
  headers?: Record<string, string | undefined>;
  pathParameters?: Record<string, string>;
  body?: string;
}

/**
 * Conflict-Free Stock Reservation Lambda (Movie-Ticket Booking Model)
 *
 * Prevents two volunteers from claiming the same inventory concurrently:
 *   e.g. Stock = 100, Volunteer A requests 70, Volunteer B requests 70.
 *   Only ONE TransactWriteCommand succeeds; the other fails with HTTP 409 Conflict.
 *
 * Tracks 4 independent quantities on Inventory:
 *   available = quantity - reservedQty - pickedUpQty
 *   deliveredQty (cumulative verified deliveries)
 */
export const handler = async (event: ApiEvent) => {
  try {
    const caller = getCaller(event);
    if (!caller) return unauthorized();

    const { method, path } = event.requestContext.http;
    const id = event.pathParameters?.id;

    if (method === "GET") {
      const result = await ddb.send(
        new ScanCommand({ TableName: RESERVATIONS_TABLE })
      );
      return ok(result.Items ?? []);
    }

    // POST /reservations — Atomic conflict-free reservation with idempotency & TTL
    if (method === "POST" && !id) {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre", "Volunteer"])) {
        return forbidden("Not authorised to reserve inventory.");
      }

      const body = JSON.parse(event.body || "{}");
      const qty = Number(body.quantity);
      const idempotencyKey =
        event.headers?.["idempotency-key"] ??
        event.headers?.["Idempotency-Key"] ??
        body.idempotencyKey;

      if (!body.inventoryItemId || !body.requestId || !idempotencyKey || qty <= 0) {
        return badRequest(
          "inventoryItemId, requestId, idempotencyKey, and quantity > 0 are required."
        );
      }

      // Check idempotency first: if same key was already processed, return it cleanly
      const existing = await ddb.send(
        new GetCommand({
          TableName: RESERVATIONS_TABLE,
          Key: { id: String(idempotencyKey) },
        })
      );
      if (existing.Item) {
        return ok({ idempotentHit: true, reservation: existing.Item });
      }

      const now = new Date();
      const ttlMinutes = Number(body.ttlMinutes ?? 15);
      const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

      const reservation = {
        id: String(idempotencyKey),
        inventoryItemId: String(body.inventoryItemId),
        requestId: String(body.requestId),
        shelterId: String(body.shelterId ?? ""),
        volunteerId: caller.userId,
        quantity: qty,
        status: "Active",
        idempotencyKey: String(idempotencyKey),
        expiresAt: expiresAt.toISOString(),
        ttl: Math.floor(expiresAt.getTime() / 1000),
        createdAt: now.toISOString(),
      };

      try {
        await ddb.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Update: {
                  TableName: INVENTORY_TABLE,
                  Key: { id: String(body.inventoryItemId) },
                  UpdateExpression:
                    "SET reservedQty = if_not_exists(reservedQty, :zero) + :qty, updatedAt = :now",
                  // Atomic guard: never allow reserved + pickedUp to exceed total quantity
                  ConditionExpression:
                    "quantity - if_not_exists(reservedQty, :zero) - if_not_exists(pickedUpQty, :zero) >= :qty",
                  ExpressionAttributeValues: {
                    ":qty": qty,
                    ":zero": 0,
                    ":now": now.toISOString(),
                  },
                },
              },
              {
                Put: {
                  TableName: RESERVATIONS_TABLE,
                  Item: reservation,
                  ConditionExpression: "attribute_not_exists(id)",
                },
              },
            ],
          })
        );
      } catch (txErr: unknown) {
        const name = (txErr as { name?: string }).name;
        if (name === "TransactionCanceledException") {
          return conflict(
            "Reservation conflict: insufficient unreserved stock or duplicate claim detected."
          );
        }
        throw txErr;
      }

      return created({ idempotentHit: false, reservation });
    }

    // POST /reservations/{id}/pickup — Move reservedQty -> pickedUpQty atomically
    if (method === "POST" && id && path.endsWith("/pickup")) {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre", "Volunteer"])) {
        return forbidden("Not authorised to confirm pickup.");
      }

      const existing = await ddb.send(
        new GetCommand({ TableName: RESERVATIONS_TABLE, Key: { id } })
      );
      if (!existing.Item || existing.Item.status !== "Active") {
        return conflict("Reservation is not in Active state for pickup.");
      }

      const qty = Number(existing.Item.quantity);
      const now = new Date().toISOString();

      await ddb.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: RESERVATIONS_TABLE,
                Key: { id },
                UpdateExpression: "SET #s = :committed, pickedUpAt = :now",
                ConditionExpression: "#s = :active",
                ExpressionAttributeNames: { "#s": "status" },
                ExpressionAttributeValues: {
                  ":active": "Active",
                  ":committed": "Committed",
                  ":now": now,
                },
              },
            },
            {
              Update: {
                TableName: INVENTORY_TABLE,
                Key: { id: String(existing.Item.inventoryItemId) },
                UpdateExpression:
                  "SET reservedQty = reservedQty - :qty, pickedUpQty = if_not_exists(pickedUpQty, :zero) + :qty",
                ConditionExpression: "reservedQty >= :qty",
                ExpressionAttributeValues: { ":qty": qty, ":zero": 0 },
              },
            },
          ],
        })
      );

      return ok({ id, status: "Committed", pickedUpQtyDelta: qty });
    }

    return badRequest("Unsupported route.");
  } catch (err) {
    console.error("reservations handler error", err);
    return serverError();
  }
};
