import {
  DeleteCommand,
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

const TABLE = process.env.INVENTORY_TABLE!;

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

    // GET /inventory — All authenticated roles can view available stock
    if (method === "GET") {
      const result = await ddb.send(new ScanCommand({ TableName: TABLE }));
      return ok(result.Items ?? []);
    }

    // POST /inventory — Admin & CollectionCentre only
    if (method === "POST") {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre"])) {
        return forbidden("Only Collection Centres and Admins can add inventory.");
      }
      const body = JSON.parse(event.body || "{}");
      if (!body.name || !body.category || !body.centre || Number(body.quantity) <= 0) {
        return badRequest("Valid name, category, centre, and quantity > 0 are required.");
      }
      if (
        !hasAnyRole(caller, ["Admin"]) &&
        caller.centreName &&
        body.centre !== caller.centreName
      ) {
        return forbidden("A Collection Centre can only add inventory to its own hub.");
      }

      const item = {
        id: crypto.randomUUID(),
        name: String(body.name).trim(),
        category: String(body.category),
        quantity: Number(body.quantity),
        reservedQty: 0,
        pickedUpQty: 0,
        deliveredQty: 0,
        centre: String(body.centre).trim(),
        condition: String(body.condition || "Good"),
        createdBy: caller.userId,
        createdAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
      return created(item);
    }

    // PATCH /inventory/{id} — Admin or owning CollectionCentre
    if (method === "PATCH" && id) {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre"])) {
        return forbidden("Insufficient permissions to update inventory.");
      }
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE, Key: { id } })
      );
      if (!existing.Item) return badRequest("Inventory item not found.");
      if (
        !hasAnyRole(caller, ["Admin"]) &&
        caller.centreName &&
        existing.Item.centre !== caller.centreName
      ) {
        return forbidden("Cannot modify another Collection Centre's inventory.");
      }

      const body = JSON.parse(event.body || "{}");
      const qty = body.quantity !== undefined ? Number(body.quantity) : existing.Item.quantity;
      if (!Number.isFinite(qty) || qty < 0) {
        return badRequest("Quantity must be 0 or greater.");
      }

      const updated = await ddb.send(
        new UpdateCommand({
          TableName: TABLE,
          Key: { id },
          UpdateExpression: "SET quantity = :qty, #cond = :cond, updatedAt = :now",
          ExpressionAttributeNames: { "#cond": "condition" },
          ExpressionAttributeValues: {
            ":qty": qty,
            ":cond": String(body.condition ?? existing.Item.condition),
            ":now": new Date().toISOString(),
          },
          ReturnValues: "ALL_NEW",
        })
      );
      return ok(updated.Attributes);
    }

    // DELETE /inventory/{id} — Admin or owning CollectionCentre
    if (method === "DELETE" && id) {
      if (!hasAnyRole(caller, ["Admin", "CollectionCentre"])) {
        return forbidden("Insufficient permissions to delete inventory.");
      }
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE, Key: { id } })
      );
      if (!existing.Item) return badRequest("Inventory item not found.");
      if (
        !hasAnyRole(caller, ["Admin"]) &&
        caller.centreName &&
        existing.Item.centre !== caller.centreName
      ) {
        return forbidden("Cannot delete another Collection Centre's inventory.");
      }
      await ddb.send(new DeleteCommand({ TableName: TABLE, Key: { id } }));
      return ok({ deleted: true, id });
    }

    return badRequest("Unsupported route.");
  } catch (err) {
    console.error("inventory handler error", err);
    return serverError();
  }
};
