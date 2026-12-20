import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface ConfirmEvent {
  arguments: {
    deliveryId: string;
    verificationCode: string;
  };
}

/**
 * Verifies OTP or QR token and atomically updates delivery status,
 * inventory stock, and shelter request fulfilment in DynamoDB.
 */
export const handler = async (event: ConfirmEvent) => {
  const { deliveryId, verificationCode } = event.arguments;
  const deliveryTable = process.env.DELIVERY_TABLE!;
  const inventoryTable = process.env.INVENTORY_TABLE!;
  const requestTable = process.env.REQUEST_TABLE!;

  const { Item: delivery } = await ddb.send(
    new GetCommand({ TableName: deliveryTable, Key: { id: deliveryId } })
  );

  if (!delivery) {
    throw new Error("Delivery record not found.");
  }

  const trimmed = verificationCode.trim();
  const valid =
    trimmed === delivery.otpCode ||
    trimmed.toUpperCase() === String(delivery.qrToken).toUpperCase();

  if (!valid) {
    throw new Error("Invalid OTP or QR verification token.");
  }

  const now = new Date().toISOString();

  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: deliveryTable,
            Key: { id: deliveryId },
            UpdateExpression: "SET #s = :delivered, deliveredAt = :now",
            ConditionExpression: "#s <> :delivered",
            ExpressionAttributeNames: { "#s": "status" },
            ExpressionAttributeValues: {
              ":delivered": "Delivered",
              ":now": now,
            },
          },
        },
        {
          Update: {
            TableName: inventoryTable,
            Key: { id: delivery.inventoryItemId },
            UpdateExpression:
              "SET quantity = quantity - :qty, reservedQty = reservedQty - :qty",
            ConditionExpression: "quantity >= :qty",
            ExpressionAttributeValues: { ":qty": delivery.quantity },
          },
        },
        {
          Update: {
            TableName: requestTable,
            Key: { id: delivery.requestId },
            UpdateExpression:
              "SET fulfilledQty = if_not_exists(fulfilledQty, :zero) + :qty",
            ExpressionAttributeValues: {
              ":qty": delivery.quantity,
              ":zero": 0,
            },
          },
        },
      ],
    })
  );

  return { ok: true, deliveredAt: now };
};
