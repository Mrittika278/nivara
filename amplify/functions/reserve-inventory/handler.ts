import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface ReserveEvent {
  arguments: {
    inventoryItemId: string;
    requestId: string;
    shelterId: string;
    volunteerId?: string;
    quantity: number;
    idempotencyKey: string;
  };
}

/**
 * Atomic DynamoDB reservation handler using TransactWriteCommand + ConditionExpression
 * to prevent double-claiming and ensure idempotency.
 */
export const handler = async (event: ReserveEvent) => {
  const {
    inventoryItemId,
    requestId,
    shelterId,
    volunteerId,
    quantity,
    idempotencyKey,
  } = event.arguments;

  if (quantity <= 0) {
    throw new Error("Quantity must be greater than 0.");
  }

  const inventoryTable = process.env.INVENTORY_TABLE!;
  const reservationTable = process.env.RESERVATION_TABLE!;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: inventoryTable,
            Key: { id: inventoryItemId },
            UpdateExpression:
              "SET reservedQty = if_not_exists(reservedQty, :zero) + :qty",
            ConditionExpression:
              "quantity - if_not_exists(reservedQty, :zero) >= :qty",
            ExpressionAttributeValues: {
              ":qty": quantity,
              ":zero": 0,
            },
          },
        },
        {
          Put: {
            TableName: reservationTable,
            Item: {
              id: idempotencyKey,
              inventoryItemId,
              requestId,
              shelterId,
              volunteerId: volunteerId ?? null,
              quantity,
              status: "Active",
              idempotencyKey,
              expiresAt,
              createdAt: now.toISOString(),
            },
            ConditionExpression: "attribute_not_exists(id)",
          },
        },
      ],
    })
  );

  return {
    ok: true,
    reservationId: idempotencyKey,
    expiresAt,
  };
};
