export type UserRole =
  | "Collection Centre"
  | "Shelter"
  | "Volunteer"
  | "Donor"
  | "Admin";

export type ItemCategory = "Blanket" | "Jacket" | "Food" | "Medicine" | "Other";
export type ItemCondition = "Excellent" | "Good" | "Needs checking";
export type UrgencyLevel = "Critical" | "High" | "Medium" | "Low";
export type RequestStatus =
  | "Pending"
  | "Partially Fulfilled"
  | "Fulfilled"
  | "Cancelled";
export type AssignmentStatus =
  | "Assigned"
  | "Picked Up"
  | "In Transit"
  | "Delivered";

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
  source?: "aws-api" | "demo-fallback";
}

export interface CreateInventoryInput {
  name: string;
  category: ItemCategory;
  quantity: number;
  centre: string;
  condition: ItemCondition;
}

export interface UpdateInventoryInput {
  quantity?: number;
  condition?: ItemCondition;
  name?: string;
}

export interface CreateRequestInput {
  shelterId: string;
  category: ItemCategory;
  itemName: string;
  requiredQty: number;
  urgency: UrgencyLevel;
  deadline: string;
  futureReservationDate?: string;
  notes?: string;
}

export interface CreateDeliveryJobInput {
  requestId: string;
  inventoryItemId: number | string;
  shelterId: string;
  pickupCentre: string;
  itemName: string;
  category: ItemCategory;
  quantity: number;
  volunteerId?: string | null;
}
