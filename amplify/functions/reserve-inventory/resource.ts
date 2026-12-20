import { defineFunction } from "@aws-amplify/backend";

export const reserveInventory = defineFunction({
  name: "reserve-inventory",
  entry: "./handler.ts",
});
