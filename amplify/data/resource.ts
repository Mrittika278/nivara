import { type ClientSchema, a, defineData } from "@aws-amplify/backend";
import { reserveInventory } from "../functions/reserve-inventory/resource";
import { confirmDelivery } from "../functions/confirm-delivery/resource";

const schema = a.schema({
  InventoryItem: a
    .model({
      name: a.string().required(),
      category: a.enum(["Blanket", "Jacket"]),
      quantity: a.integer().required(),
      reservedQty: a.integer().default(0),
      centre: a.string().required(),
      condition: a.string().required(),
    })
    .authorization((allow) => [
      allow.groups(["Admin"]).to(["create", "read", "update", "delete"]),
      allow.groups(["Shelter", "Volunteer"]).to(["read"]),
    ]),

  Shelter: a
    .model({
      name: a.string().required(),
      city: a.string().required(),
      address: a.string().required(),
      contactPerson: a.string().required(),
      phone: a.string().required(),
      email: a.string().required(),
      capacity: a.integer().required(),
      currentOccupancy: a.integer().default(0),
      status: a.enum(["Active", "Full", "Inactive"]),
    })
    .authorization((allow) => [
      allow.groups(["Admin"]).to(["create", "read", "update", "delete"]),
      allow.groups(["Shelter"]).to(["read", "update"]),
      allow.groups(["Volunteer"]).to(["read"]),
    ]),

  EmergencyRequest: a
    .model({
      shelterId: a.id().required(),
      category: a.enum(["Blanket", "Jacket"]),
      itemName: a.string().required(),
      requiredQty: a.integer().required(),
      fulfilledQty: a.integer().default(0),
      urgency: a.enum(["Critical", "High", "Medium", "Low"]),
      deadline: a.date().required(),
      status: a.enum(["Pending", "PartiallyFulfilled", "Fulfilled", "Cancelled"]),
      notes: a.string(),
    })
    .authorization((allow) => [
      allow.groups(["Admin", "Shelter"]).to(["create", "read", "update"]),
      allow.groups(["Volunteer"]).to(["read"]),
    ]),

  Volunteer: a
    .model({
      name: a.string().required(),
      phone: a.string().required(),
      email: a.string().required(),
      city: a.string().required(),
      availability: a.enum(["Available", "OnDelivery", "Offline"]),
      vehicleType: a.string().required(),
      completedDeliveries: a.integer().default(0),
    })
    .authorization((allow) => [
      allow.groups(["Admin"]).to(["create", "read", "update", "delete"]),
      allow.groups(["Volunteer"]).to(["read", "update"]),
    ]),

  InventoryReservation: a
    .model({
      inventoryItemId: a.id().required(),
      requestId: a.id().required(),
      shelterId: a.id().required(),
      volunteerId: a.id(),
      quantity: a.integer().required(),
      status: a.enum(["Active", "Committed", "Expired", "Released"]),
      idempotencyKey: a.string().required(),
      expiresAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.groups(["Admin", "Volunteer"]).to(["read"]),
    ]),

  DeliveryAssignment: a
    .model({
      requestId: a.id().required(),
      inventoryItemId: a.id().required(),
      shelterId: a.id().required(),
      volunteerId: a.id(),
      pickupCentre: a.string().required(),
      itemName: a.string().required(),
      quantity: a.integer().required(),
      status: a.enum(["Assigned", "PickedUp", "InTransit", "Delivered"]),
      otpCode: a.string().required(),
      qrToken: a.string().required(),
      deliveredAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.groups(["Admin"]).to(["create", "read", "update"]),
      allow.groups(["Volunteer"]).to(["read", "update"]),
      allow.groups(["Shelter"]).to(["read"]),
    ]),

  AppNotification: a
    .model({
      audience: a.enum(["Admin", "Volunteer", "Shelter"]),
      title: a.string().required(),
      message: a.string().required(),
      severity: a.enum(["critical", "info", "success"]),
      read: a.boolean().default(false),
    })
    .authorization((allow) => [allow.authenticated()]),

  reserveInventory: a
    .mutation()
    .arguments({
      inventoryItemId: a.id().required(),
      requestId: a.id().required(),
      shelterId: a.id().required(),
      volunteerId: a.id(),
      quantity: a.integer().required(),
      idempotencyKey: a.string().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.groups(["Admin", "Volunteer"])])
    .handler(a.handler.function(reserveInventory)),

  confirmDelivery: a
    .mutation()
    .arguments({
      deliveryId: a.id().required(),
      verificationCode: a.string().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.groups(["Admin", "Volunteer", "Shelter"])])
    .handler(a.handler.function(confirmDelivery)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
