import { PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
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

const TABLE = process.env.DONATIONS_TABLE!;

interface ApiEvent {
  requestContext: {
    http: { method: string; path: string };
    authorizer?: { jwt?: { claims?: Record<string, string | string[] | undefined> } };
  };
  body?: string;
}

export const handler = async (event: ApiEvent) => {
  try {
    const caller = getCaller(event);
    if (!caller) return unauthorized();

    const method = event.requestContext.http.method;

    if (method === "GET") {
      if (!hasAnyRole(caller, ["Admin", "Donor", "CollectionCentre"])) {
        return forbidden("Not authorised to view donations.");
      }
      const result = await ddb.send(new ScanCommand({ TableName: TABLE }));
      const items = result.Items ?? [];
      const filtered = hasAnyRole(caller, ["Admin"])
        ? items
        : items.filter((d) => d.donorId === caller.userId);
      return ok(filtered);
    }

    if (method === "POST") {
      if (!hasAnyRole(caller, ["Donor", "Admin"])) {
        return forbidden("Only Donors and Admins can initiate donations.");
      }
      const body = JSON.parse(event.body || "{}");
      const amount = Number(body.amount);
      if (!body.centreName || !Number.isFinite(amount) || amount < 100) {
        return badRequest("centreName and amount >= 100 are required.");
      }

      const id = `don-${crypto.randomUUID().slice(0, 8)}`;
      const entry = {
        id,
        donorId: caller.userId,
        donorEmail: caller.email,
        centreName: String(body.centreName),
        amount,
        currency: "INR",
        purpose: String(body.purpose || "Essential relief supplies"),
        receiptId: `NVR-SBX-${new Date().getFullYear()}-${id.slice(-4).toUpperCase()}`,
        sandbox: true,
        createdAt: new Date().toISOString(),
      };

      await ddb.send(new PutCommand({ TableName: TABLE, Item: entry }));
      return created(entry);
    }

    return badRequest("Unsupported route.");
  } catch (err) {
    console.error("donations handler error", err);
    return serverError();
  }
};
