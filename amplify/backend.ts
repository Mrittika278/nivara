import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { reserveInventory } from "./functions/reserve-inventory/resource";
import { confirmDelivery } from "./functions/confirm-delivery/resource";

export const backend = defineBackend({
  auth,
  data,
  reserveInventory,
  confirmDelivery,
});
