import {
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import crypto from "node:crypto";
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

const JOBS_TABLE = process.env.JOBS_TABLE!;
const INVENTORY_TABLE = process.env.INVENTORY_TABLE!;

interface ApiEvent {
  requestContext: {
    http: { method: string; path: string };
    authorizer?: { jwt?: { claims?: Record<string, string | string[] | undefined> } };
  };
  pathParameters?: Record<string, string>;
  body?: string;
}

export const handler = async (event: ApiEvent) => {
  try {
    const caller = getCaller(event);
    if (!caller) return unauthorized();

    const { method, path } = event.requestContext.http;
    const id = event.pathParameters?.id;

    // GET /jobs — Authenticated users can view jobs
    if (method === "GET") {
      const result = await ddb.send(new ScanCommand({ TableName: JOBS_TABLE }));
      return ok(result.Items ?? []);
    }

    // POST /jobs — CollectionCentre & Admin atomically reserve stock and create delivery job
    if (method === "POST" && !id) {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre"])) {
        return forbidden("Only Collection Centres and Admins can create delivery jobs.");
      }

      const body = JSON.parse(event.body || "{}");
      const qty = Number(body.quantity);
      if (!body.requestId || !body.inventoryItemId || !body.shelterId || qty <= 0) {
        return badRequest("requestId, inventoryItemId, shelterId, and quantity > 0 are required.");
      }

      const jobId = `job-${crypto.randomUUID().slice(0, 8)}`;
      const otpCode = String(crypto.randomInt(100000, 999999));
      const now = new Date().toISOString();

      const job = {
        id: jobId,
        requestId: String(body.requestId),
        inventoryItemId: String(body.inventoryItemId),
        shelterId: String(body.shelterId),
        volunteerId: body.volunteerId ?? null,
        pickupCentre: String(body.pickupCentre),
        itemName: String(body.itemName),
        category: String(body.category || "Blanket"),
        quantity: qty,
        status: "Assigned",
        otpCode,
        qrToken: `NVR-QR-${jobId.toUpperCase()}-${otpCode}`,
        createdAt: now,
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
                    "SET reservedQty = if_not_exists(reservedQty, :zero) + :qty",
                  ConditionExpression:
                    "quantity - if_not_exists(reservedQty, :zero) >= :qty",
                  ExpressionAttributeValues: { ":qty": qty, ":zero": 0 },
                },
              },
              {
                Put: {
                  TableName: JOBS_TABLE,
                  Item: job,
                  ConditionExpression: "attribute_not_exists(id)",
                },
              },
            ],
          })
        );
      } catch (txErr: unknown) {
        const name = (txErr as { name?: string }).name;
        if (name === "TransactionCanceledException") {
          return conflict("Insufficient available stock to create this delivery job.");
        }
        throw txErr;
      }

      return created(job);
    }

    // POST /jobs/{id}/accept — Volunteer atomically claims an unassigned job
    if (method === "POST" && id && path.endsWith("/accept")) {
      if (!hasAnyRole(caller, ["Volunteer", "Admin"])) {
        return forbidden("Only Volunteers and Admins can accept delivery jobs.");
      }

      try {
        const updated = await ddb.send(
          new UpdateCommand({
            TableName: JOBS_TABLE,
            Key: { id },
            UpdateExpression: "SET volunteerId = :vid, acceptedAt = :now",
            ConditionExpression:
              "attribute_exists(id) AND (attribute_not_exists(volunteerId) OR volunteerId = :null)",
            ExpressionAttributeValues: {
              ":vid": caller.userId,
              ":null": null,
              ":now": new Date().toISOString(),
            },
            ReturnValues: "ALL_NEW",
          })
        );
        return ok(updated.Attributes);
      } catch (condErr: unknown) {
        const name = (condErr as { name?: string }).name;
        if (name === "ConditionalCheckFailedException") {
          return conflict(
            "This delivery job has already been accepted by another volunteer."
          );
        }
        throw condErr;
      }
    }

    return badRequest("Unsupported route.");
  } catch (err) {
    console.error("jobs handler error", err);
    return serverError();
  }
};
