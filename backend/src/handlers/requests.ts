import {
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import crypto from "node:crypto";
import { getCaller, hasAnyRole } from "../lib/auth.js";
import {
  badRequest,
  created,
  ddb,
  forbidden,
  ok,
  serverError,
  unauthorized,
} from "../lib/dynamo.js";

const TABLE = process.env.REQUESTS_TABLE!;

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

    const method = event.requestContext.http.method;
    const id = event.pathParameters?.id;

    // GET /requests — All authenticated roles can view shelter requests
    if (method === "GET") {
      const result = await ddb.send(new ScanCommand({ TableName: TABLE }));
      return ok(result.Items ?? []);
    }

    // POST /requests — Shelter & Admin only (Donors/Volunteers explicitly forbidden)
    if (method === "POST") {
      if (!hasAnyRole(caller, ["Admin", "Shelter"])) {
        return forbidden("Only Shelters and Admins can create item requests.");
      }
      const body = JSON.parse(event.body || "{}");
      if (
        !body.shelterId ||
        !body.itemName ||
        !body.category ||
        Number(body.requiredQty) <= 0 ||
        !body.deadline
      ) {
        return badRequest(
          "shelterId, itemName, category, requiredQty > 0, and deadline are required."
        );
      }

      if (
        !hasAnyRole(caller, ["Admin"]) &&
        caller.shelterId &&
        body.shelterId !== caller.shelterId
      ) {
        return forbidden("A Shelter can only create requests for itself.");
      }

      const now = new Date().toISOString();
      const item = {
        id: `req-${crypto.randomUUID().slice(0, 8)}`,
        shelterId: String(body.shelterId),
        category: String(body.category),
        itemName: String(body.itemName).trim(),
        requiredQty: Number(body.requiredQty),
        fulfilledQty: 0,
        urgency: String(body.urgency || "High"),
        deadline: String(body.deadline),
        futureReservationDate: body.futureReservationDate
          ? String(body.futureReservationDate)
          : undefined,
        notes: body.notes ? String(body.notes).trim() : undefined,
        status: "Pending",
        createdBy: caller.userId,
        createdAt: now,
        updatedAt: now,
      };

      await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
      return created(item);
    }

    // PATCH /requests/{id} — Owning Shelter, Admin, or CollectionCentre (status updates)
    if (method === "PATCH" && id) {
      if (!hasAnyRole(caller, ["Admin", "Shelter", "CollectionCentre"])) {
        return forbidden("Insufficient permissions to update this request.");
      }
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE, Key: { id } })
      );
      if (!existing.Item) return badRequest("Request not found.");

      if (
        !hasAnyRole(caller, ["Admin", "CollectionCentre"]) &&
        caller.shelterId &&
        existing.Item.shelterId !== caller.shelterId
      ) {
        return forbidden("Cannot modify another Shelter's request.");
      }

      const body = JSON.parse(event.body || "{}");
      const updated = await ddb.send(
        new UpdateCommand({
          TableName: TABLE,
          Key: { id },
          UpdateExpression:
            "SET #s = :status, urgency = :urgency, deadline = :deadline, updatedAt = :now",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: {
            ":status": String(body.status ?? existing.Item.status),
            ":urgency": String(body.urgency ?? existing.Item.urgency),
            ":deadline": String(body.deadline ?? existing.Item.deadline),
            ":now": new Date().toISOString(),
          },
          ReturnValues: "ALL_NEW",
        })
      );
      return ok(updated.Attributes);
    }

    return badRequest("Unsupported route.");
  } catch (err) {
    console.error("requests handler error", err);
    return serverError();
  }
};
