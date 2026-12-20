export type ItemCategory = "Blanket" | "Jacket" | "Food" | "Medicine" | "Other";
export type ItemCondition = "Excellent" | "Good" | "Needs checking";

export interface InventoryItem {
  id: number;
  name: string;
  category: ItemCategory | string;
  quantity: number;
  reservedQty?: number;
  pickedUpQty?: number;
  deliveredQty?: number;
  centre: string;
  condition: ItemCondition | string;
}

export type ShelterStatus = "Active" | "Full" | "Inactive";
export type UrgencyLevel = "Critical" | "High" | "Medium" | "Low";
export type RequestStatus = "Pending" | "Partially Fulfilled" | "Fulfilled" | "Cancelled";

export interface EmergencyRequest {
  id: string;
  shelterId: string;
  category: ItemCategory;
  itemName: string;
  requiredQty: number;
  fulfilledQty: number;
  urgency: UrgencyLevel;
  deadline: string;
  status: RequestStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShelterRequirement {
  id: string;
  category: ItemCategory;
  itemName: string;
  requiredQty: number;
  fulfilledQty: number;
  urgency: UrgencyLevel;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Shelter {
  id: string;
  name: string;
  city: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  capacity: number;
  currentOccupancy: number;
  status: ShelterStatus;
  lat?: number;
  lng?: number;
  requirements: ShelterRequirement[];
  createdAt: string;
}

export type VolunteerAvailability = "Available" | "On Delivery" | "Offline";
export type VehicleType = "Two-Wheeler" | "Car / Hatchback" | "Van / Pickup" | "On Foot";

export interface Volunteer {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  availability: VolunteerAvailability;
  vehicleType: VehicleType;
  completedDeliveries: number;
  lat?: number;
  lng?: number;
  lastLocationUpdatedAt?: string;
  createdAt: string;
}

export type AssignmentStatus = "Assigned" | "Picked Up" | "In Transit" | "Delivered";

export interface DeliveryAssignment {
  id: string;
  requestId: string;
  inventoryItemId: number;
  shelterId: string;
  volunteerId: string | null;
  pickupCentre: string;
  itemName: string;
  category: ItemCategory;
  quantity: number;
  status: AssignmentStatus;
  otpCode: string;
  qrToken: string;
  deliveredAt?: string;
  createdAt: string;
}

export type NotificationAudience =
  | "Admin"
  | "Collection Centre"
  | "Volunteer"
  | "Shelter"
  | "Donor";

export interface AppNotification {
  id: string;
  audience: NotificationAudience;
  title: string;
  message: string;
  severity: "critical" | "info" | "success";
  read: boolean;
  createdAt: string;
}

export interface DonorDonation {
  id: string;
  donorName: string;
  donorEmail: string;
  centreName: string;
  amount: number;
  currency: "INR";
  purpose: string;
  receiptId: string;
  sandbox: true;
  createdAt: string;
}

export interface FutureReservation {
  id: string;
  shelterId: string;
  centreName: string;
  category: ItemCategory;
  itemName: string;
  quantity: number;
  neededDate: string;
  status: "Unconfirmed Hold" | "Confirmed" | "Expired" | "Cancelled";
  expiresAt: string;
  createdAt: string;
}

export type ReservationStatus = "Active" | "Committed" | "Expired" | "Released";

export interface InventoryReservation {
  id: string;
  inventoryItemId: number;
  requestId: string;
  shelterId: string;
  volunteerId: string | null;
  quantity: number;
  status: ReservationStatus;
  idempotencyKey: string;
  expiresAt: string;
  createdAt: string;
}

export interface ReallocationRecommendation {
  id: string;
  assignmentId: string;
  fromShelterId: string;
  toShelterId: string;
  toRequestId: string;
  itemName: string;
  quantity: number;
  reason: string;
  status: "Pending Review" | "Approved" | "Dismissed";
}
