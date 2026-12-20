import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization,Idempotency-Key",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
};

export function json(statusCode: number, payload: unknown): HttpResponse {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  };
}

export const ok = (data: unknown) => json(200, { ok: true, data });
export const created = (data: unknown) => json(201, { ok: true, data });
export const badRequest = (error: string) => json(400, { ok: false, error });
export const unauthorized = (error = "Authentication required.") =>
  json(401, { ok: false, error });
export const forbidden = (error = "Insufficient role permissions.") =>
  json(403, { ok: false, error });
export const conflict = (error: string) => json(409, { ok: false, error });
export const serverError = (error = "Internal server error.") =>
  json(500, { ok: false, error });
