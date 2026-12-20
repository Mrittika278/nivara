import type {
  AppNotification,
  DeliveryAssignment,
  DonorDonation,
  EmergencyRequest,
  FutureReservation,
  InventoryItem,
  InventoryReservation,
  Shelter,
  Volunteer,
} from "../types/domain";

const STORAGE_KEYS = {
  INVENTORY: "blanket_run_inventory_v1",
  SHELTERS: "blanket_run_shelters_v1",
  REQUESTS: "blanket_run_requests_v1",
  VOLUNTEERS: "blanket_run_volunteers_v1",
  ASSIGNMENTS: "blanket_run_assignments_v2",
  RESERVATIONS: "blanket_run_reservations_v2",
  NOTIFICATIONS: "blanket_run_notifications_v2",
  DONATIONS: "nivara_donations_v1",
  FUTURE_RESERVATIONS: "nivara_future_reservations_v1",
  EMERGENCY_MODE: "nivara_emergency_mode_v1",
} as const;

const DEFAULT_INVENTORY: InventoryItem[] = [
  { id: 1, name: "Winter Blankets", category: "Blanket", quantity: 120, centre: "Coimbatore Central", condition: "Good" },
  { id: 2, name: "Woollen Blankets", category: "Blanket", quantity: 85, centre: "Tiruppur Centre", condition: "Excellent" },
  { id: 3, name: "Winter Jackets", category: "Jacket", quantity: 45, centre: "Coimbatore Central", condition: "Good" },
  { id: 4, name: "Cotton Blankets", category: "Blanket", quantity: 12, centre: "Erode Centre", condition: "Good" },
  { id: 5, name: "Dry Ration Kits", category: "Food", quantity: 60, centre: "Coimbatore Central", condition: "Excellent" },
  { id: 6, name: "First Aid & Essential Meds", category: "Medicine", quantity: 35, centre: "Tiruppur Centre", condition: "Excellent" },
];

const DEFAULT_SHELTERS: Shelter[] = [
  {
    id: "sh-1",
    name: "Hope Shelter",
    city: "Coimbatore",
    address: "42 Race Course Road, Gopalapuram, Coimbatore",
    contactPerson: "Anitha Krishnan",
    phone: "+91 98422 11204",
    email: "contact@hopeshelter.org",
    capacity: 150,
    currentOccupancy: 128,
    status: "Active",
    lat: 10.9965,
    lng: 76.9614,
    createdAt: "2026-12-01T09:00:00Z",
    requirements: [
      { id: "req-1", category: "Blanket", itemName: "Winter Blankets", requiredQty: 100, fulfilledQty: 20, urgency: "Critical" },
      { id: "req-2", category: "Jacket", itemName: "Winter Jackets", requiredQty: 40, fulfilledQty: 15, urgency: "High" },
    ],
  },
  {
    id: "sh-2",
    name: "Sunrise Care Centre",
    city: "Tiruppur",
    address: "18 Avinashi Main Road, Tiruppur",
    contactPerson: "Karthik Subramanian",
    phone: "+91 97890 44312",
    email: "care@sunrisecentre.org",
    capacity: 90,
    currentOccupancy: 74,
    status: "Active",
    lat: 11.121,
    lng: 77.354,
    createdAt: "2026-12-04T11:30:00Z",
    requirements: [
      { id: "req-3", category: "Blanket", itemName: "Woollen Blankets", requiredQty: 60, fulfilledQty: 15, urgency: "High" },
    ],
  },
  {
    id: "sh-3",
    name: "Safe Haven",
    city: "Erode",
    address: "7 Perundurai Road, Erode",
    contactPerson: "Meenakshi Sundaram",
    phone: "+91 94431 78901",
    email: "info@safehavenerode.org",
    capacity: 70,
    currentOccupancy: 70,
    status: "Full",
    lat: 11.3312,
    lng: 77.7295,
    createdAt: "2026-12-08T14:15:00Z",
    requirements: [
      { id: "req-4", category: "Blanket", itemName: "Cotton Blankets", requiredQty: 50, fulfilledQty: 20, urgency: "High" },
      { id: "req-5", category: "Jacket", itemName: "Winter Jackets", requiredQty: 25, fulfilledQty: 25, urgency: "Low" },
    ],
  },
];

const DEFAULT_REQUESTS: EmergencyRequest[] = [
  {
    id: "req-1",
    shelterId: "sh-1",
    category: "Blanket",
    itemName: "Winter Blankets",
    requiredQty: 100,
    fulfilledQty: 20,
    urgency: "Critical",
    deadline: "2026-12-19",
    status: "Partially Fulfilled",
    notes: "Night temperatures dropping; urgent need for new arrivals.",
    createdAt: "2026-12-15T08:30:00Z",
    updatedAt: "2026-12-16T10:00:00Z",
  },
  {
    id: "req-2",
    shelterId: "sh-1",
    category: "Jacket",
    itemName: "Winter Jackets",
    requiredQty: 40,
    fulfilledQty: 15,
    urgency: "High",
    deadline: "2026-12-21",
    status: "Partially Fulfilled",
    notes: "Adult medium/large sizes preferred.",
    createdAt: "2026-12-15T09:15:00Z",
    updatedAt: "2026-12-16T11:20:00Z",
  },
  {
    id: "req-3",
    shelterId: "sh-2",
    category: "Blanket",
    itemName: "Woollen Blankets",
    requiredQty: 60,
    fulfilledQty: 15,
    urgency: "High",
    deadline: "2026-12-20",
    status: "Partially Fulfilled",
    createdAt: "2026-12-16T07:45:00Z",
    updatedAt: "2026-12-16T07:45:00Z",
  },
  {
    id: "req-4",
    shelterId: "sh-3",
    category: "Blanket",
    itemName: "Cotton Blankets",
    requiredQty: 50,
    fulfilledQty: 20,
    urgency: "High",
    deadline: "2026-12-22",
    status: "Partially Fulfilled",
    createdAt: "2026-12-16T13:00:00Z",
    updatedAt: "2026-12-16T13:00:00Z",
  },
  {
    id: "req-5",
    shelterId: "sh-3",
    category: "Jacket",
    itemName: "Winter Jackets",
    requiredQty: 25,
    fulfilledQty: 25,
    urgency: "Low",
    deadline: "2026-12-18",
    status: "Fulfilled",
    createdAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T16:30:00Z",
  },
];

const DEFAULT_VOLUNTEERS: Volunteer[] = [
  {
    id: "vol-1",
    name: "Arjun Menon",
    phone: "+91 98940 22110",
    email: "arjun.menon@volunteer.org",
    city: "Coimbatore",
    availability: "Available",
    vehicleType: "Van / Pickup",
    completedDeliveries: 14,
    lat: 11.0225,
    lng: 76.9602,
    lastLocationUpdatedAt: "2026-12-20T12:40:00Z",
    createdAt: "2026-12-01T08:00:00Z",
  },
  {
    id: "vol-2",
    name: "Divya Bharathi",
    phone: "+91 97876 54321",
    email: "divya.b@volunteer.org",
    city: "Tiruppur",
    availability: "On Delivery",
    vehicleType: "Car / Hatchback",
    completedDeliveries: 9,
    lat: 11.1148,
    lng: 77.3485,
    lastLocationUpdatedAt: "2026-12-20T12:55:00Z",
    createdAt: "2026-12-03T10:30:00Z",
  },
  {
    id: "vol-3",
    name: "Senthil Kumar",
    phone: "+91 94421 88776",
    email: "senthil.k@volunteer.org",
    city: "Erode",
    availability: "Available",
    vehicleType: "Two-Wheeler",
    completedDeliveries: 6,
    lat: 11.3375,
    lng: 77.721,
    lastLocationUpdatedAt: "2026-12-20T11:20:00Z",
    createdAt: "2026-12-06T12:15:00Z",
  },
];

const DEFAULT_ASSIGNMENTS: DeliveryAssignment[] = [
  {
    id: "del-1",
    requestId: "req-3",
    inventoryItemId: 2,
    shelterId: "sh-2",
    volunteerId: "vol-2",
    pickupCentre: "Tiruppur Centre",
    itemName: "Woollen Blankets",
    category: "Blanket",
    quantity: 15,
    status: "In Transit",
    otpCode: "482910",
    qrToken: "NVR-QR-DEL1-482910",
    createdAt: "2026-12-19T09:00:00Z",
  },
  {
    id: "del-2",
    requestId: "req-1",
    inventoryItemId: 1,
    shelterId: "sh-1",
    volunteerId: "vol-1",
    pickupCentre: "Coimbatore Central",
    itemName: "Winter Blankets",
    category: "Blanket",
    quantity: 25,
    status: "Picked Up",
    otpCode: "739204",
    qrToken: "NVR-QR-DEL2-739204",
    createdAt: "2026-12-20T07:30:00Z",
  },
  {
    id: "del-3",
    requestId: "req-2",
    inventoryItemId: 3,
    shelterId: "sh-1",
    volunteerId: "vol-3",
    pickupCentre: "Coimbatore Central",
    itemName: "Winter Jackets",
    category: "Jacket",
    quantity: 12,
    status: "Assigned",
    otpCode: "518462",
    qrToken: "NVR-QR-DEL3-518462",
    createdAt: "2026-12-20T08:45:00Z",
  },
  {
    id: "del-4",
    requestId: "req-5",
    inventoryItemId: 3,
    shelterId: "sh-3",
    volunteerId: "vol-1",
    pickupCentre: "Coimbatore Central",
    itemName: "Winter Jackets",
    category: "Jacket",
    quantity: 25,
    status: "Delivered",
    otpCode: "664129",
    qrToken: "NVR-QR-DEL4-664129",
    deliveredAt: "2026-12-18T16:40:00Z",
    createdAt: "2026-12-18T10:00:00Z",
  },
  {
    id: "del-5",
    requestId: "req-4",
    inventoryItemId: 4,
    shelterId: "sh-3",
    volunteerId: "vol-3",
    pickupCentre: "Erode Centre",
    itemName: "Cotton Blankets",
    category: "Blanket",
    quantity: 20,
    status: "Delivered",
    otpCode: "903155",
    qrToken: "NVR-QR-DEL5-903155",
    deliveredAt: "2026-12-17T14:15:00Z",
    createdAt: "2026-12-17T08:00:00Z",
  },
  // Unassigned open delivery jobs for Volunteer Jobs page
  {
    id: "job-open-1",
    requestId: "req-1",
    inventoryItemId: 1,
    shelterId: "sh-1",
    volunteerId: null,
    pickupCentre: "Coimbatore Central",
    itemName: "Winter Blankets",
    category: "Blanket",
    quantity: 30,
    status: "Assigned",
    otpCode: "312884",
    qrToken: "NVR-QR-JOB1-312884",
    createdAt: "2026-12-20T10:15:00Z",
  },
  {
    id: "job-open-2",
    requestId: "req-3",
    inventoryItemId: 6,
    shelterId: "sh-2",
    volunteerId: null,
    pickupCentre: "Tiruppur Centre",
    itemName: "First Aid & Essential Meds",
    category: "Medicine",
    quantity: 10,
    status: "Assigned",
    otpCode: "847201",
    qrToken: "NVR-QR-JOB2-847201",
    createdAt: "2026-12-20T11:05:00Z",
  },
  {
    id: "job-open-3",
    requestId: "req-4",
    inventoryItemId: 5,
    shelterId: "sh-3",
    volunteerId: null,
    pickupCentre: "Coimbatore Central",
    itemName: "Dry Ration Kits",
    category: "Food",
    quantity: 18,
    status: "Assigned",
    otpCode: "209457",
    qrToken: "NVR-QR-JOB3-209457",
    createdAt: "2026-12-20T11:45:00Z",
  },
];

const DEFAULT_RESERVATIONS: InventoryReservation[] = [
  {
    id: "res-demo-1",
    inventoryItemId: 1,
    requestId: "req-1",
    shelterId: "sh-1",
    volunteerId: "vol-1",
    quantity: 25,
    status: "Active",
    idempotencyKey: "idem-req1-item1-25",
    expiresAt: "2026-12-21T18:30:00Z",
    createdAt: "2026-12-20T09:10:00Z",
  },
  {
    id: "res-demo-2",
    inventoryItemId: 2,
    requestId: "req-3",
    shelterId: "sh-2",
    volunteerId: "vol-2",
    quantity: 15,
    status: "Committed",
    idempotencyKey: "idem-req3-item2-15",
    expiresAt: "2026-12-20T19:00:00Z",
    createdAt: "2026-12-19T08:45:00Z",
  },
  {
    id: "res-demo-3",
    inventoryItemId: 3,
    requestId: "req-2",
    shelterId: "sh-1",
    volunteerId: "vol-3",
    quantity: 12,
    status: "Active",
    idempotencyKey: "idem-req2-item3-12",
    expiresAt: "2026-12-21T19:00:00Z",
    createdAt: "2026-12-20T08:50:00Z",
  },
  {
    id: "res-demo-4",
    inventoryItemId: 4,
    requestId: "req-4",
    shelterId: "sh-3",
    volunteerId: null,
    quantity: 10,
    status: "Expired",
    idempotencyKey: "idem-req4-item4-10",
    expiresAt: "2026-12-18T12:00:00Z",
    createdAt: "2026-12-18T11:45:00Z",
  },
  {
    id: "res-demo-5",
    inventoryItemId: 5,
    requestId: "req-1",
    shelterId: "sh-1",
    volunteerId: null,
    quantity: 15,
    status: "Released",
    idempotencyKey: "idem-req1-item5-15",
    expiresAt: "2026-12-19T14:00:00Z",
    createdAt: "2026-12-19T13:45:00Z",
  },
];

const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  {
    id: "notif-1",
    audience: "Admin",
    title: "Critical Shelter Request",
    message: "Hope Shelter (Coimbatore) urgently needs 80 more Winter Blankets.",
    severity: "critical",
    read: false,
    createdAt: "2026-12-20T08:35:00Z",
  },
  {
    id: "notif-centre-1",
    audience: "Collection Centre",
    title: "Dispatch Ready at Coimbatore Central",
    message: "30 Winter Blankets requested for Hope Shelter awaiting volunteer pickup.",
    severity: "info",
    read: false,
    createdAt: "2026-12-20T09:15:00Z",
  },
  {
    id: "notif-centre-2",
    audience: "Collection Centre",
    title: "Low Stock Alert: Cotton Blankets",
    message: "Erode Centre has only 12 Cotton Blankets remaining.",
    severity: "critical",
    read: false,
    createdAt: "2026-12-20T10:00:00Z",
  },
  {
    id: "notif-2",
    audience: "Volunteer",
    title: "Delivery Assignment Active",
    message: "Divya Bharathi is in transit with 15 Woollen Blankets to Sunrise Care Centre.",
    severity: "info",
    read: false,
    createdAt: "2026-12-20T09:05:00Z",
  },
  {
    id: "notif-vol-2",
    audience: "Volunteer",
    title: "3 Open Delivery Jobs Available",
    message: "New pickups ready at Coimbatore Central & Tiruppur Centre.",
    severity: "success",
    read: false,
    createdAt: "2026-12-20T11:45:00Z",
  },
  {
    id: "notif-3",
    audience: "Shelter",
    title: "Delivery In Transit",
    message: "Sunrise Care Centre: 15 Woollen Blankets from Tiruppur Centre are on the way.",
    severity: "info",
    read: false,
    createdAt: "2026-12-20T09:10:00Z",
  },
  {
    id: "notif-donor-1",
    audience: "Donor",
    title: "Sandbox Receipt Issued",
    message: "Thank you! Receipt NVR-SBX-2026-002 recorded for Tiruppur Centre.",
    severity: "success",
    read: false,
    createdAt: "2026-12-19T15:20:00Z",
  },
];

const DEFAULT_DONATIONS: DonorDonation[] = [
  {
    id: "don-1",
    donorName: "Kaveri Foundation",
    donorEmail: "donor@nivara.org",
    centreName: "Coimbatore Central",
    amount: 25000,
    currency: "INR",
    purpose: "Winter blankets & dry ration kits",
    receiptId: "NVR-SBX-2026-001",
    sandbox: true,
    createdAt: "2026-12-14T11:00:00Z",
  },
  {
    id: "don-2",
    donorName: "Kaveri Foundation",
    donorEmail: "donor@nivara.org",
    centreName: "Tiruppur Centre",
    amount: 12000,
    currency: "INR",
    purpose: "Essential medicines & jackets",
    receiptId: "NVR-SBX-2026-002",
    sandbox: true,
    createdAt: "2026-12-17T15:20:00Z",
  },
];

const DEFAULT_FUTURE_RESERVATIONS: FutureReservation[] = [
  {
    id: "fres-1",
    shelterId: "sh-1",
    centreName: "Coimbatore Central",
    category: "Food",
    itemName: "Dry Ration Kits",
    quantity: 20,
    neededDate: "2026-12-23",
    status: "Unconfirmed Hold",
    expiresAt: "2026-12-21T18:00:00Z",
    createdAt: "2026-12-19T10:00:00Z",
  },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export const storage = {
  getInventory(): InventoryItem[] {
    return readJson<InventoryItem[]>(STORAGE_KEYS.INVENTORY, DEFAULT_INVENTORY);
  },
  saveInventory(items: InventoryItem[]): void {
    writeJson(STORAGE_KEYS.INVENTORY, items);
  },
  getShelters(): Shelter[] {
    return readJson<Shelter[]>(STORAGE_KEYS.SHELTERS, DEFAULT_SHELTERS);
  },
  saveShelters(shelters: Shelter[]): void {
    writeJson(STORAGE_KEYS.SHELTERS, shelters);
  },
  getRequests(): EmergencyRequest[] {
    return readJson<EmergencyRequest[]>(STORAGE_KEYS.REQUESTS, DEFAULT_REQUESTS);
  },
  saveRequests(requests: EmergencyRequest[]): void {
    writeJson(STORAGE_KEYS.REQUESTS, requests);
  },
  getVolunteers(): Volunteer[] {
    return readJson<Volunteer[]>(STORAGE_KEYS.VOLUNTEERS, DEFAULT_VOLUNTEERS);
  },
  saveVolunteers(volunteers: Volunteer[]): void {
    writeJson(STORAGE_KEYS.VOLUNTEERS, volunteers);
  },
  getAssignments(): DeliveryAssignment[] {
    return readJson<DeliveryAssignment[]>(
      STORAGE_KEYS.ASSIGNMENTS,
      DEFAULT_ASSIGNMENTS
    );
  },
  saveAssignments(assignments: DeliveryAssignment[]): void {
    writeJson(STORAGE_KEYS.ASSIGNMENTS, assignments);
  },
  getReservations(): InventoryReservation[] {
    return readJson<InventoryReservation[]>(
      STORAGE_KEYS.RESERVATIONS,
      DEFAULT_RESERVATIONS
    );
  },
  saveReservations(reservations: InventoryReservation[]): void {
    writeJson(STORAGE_KEYS.RESERVATIONS, reservations);
  },
  getNotifications(): AppNotification[] {
    return readJson<AppNotification[]>(
      STORAGE_KEYS.NOTIFICATIONS,
      DEFAULT_NOTIFICATIONS
    );
  },
  saveNotifications(notifications: AppNotification[]): void {
    writeJson(STORAGE_KEYS.NOTIFICATIONS, notifications);
  },
  getDonations(): DonorDonation[] {
    return readJson<DonorDonation[]>(STORAGE_KEYS.DONATIONS, DEFAULT_DONATIONS);
  },
  saveDonations(donations: DonorDonation[]): void {
    writeJson(STORAGE_KEYS.DONATIONS, donations);
  },
  getFutureReservations(): FutureReservation[] {
    return readJson<FutureReservation[]>(
      STORAGE_KEYS.FUTURE_RESERVATIONS,
      DEFAULT_FUTURE_RESERVATIONS
    );
  },
  saveFutureReservations(items: FutureReservation[]): void {
    writeJson(STORAGE_KEYS.FUTURE_RESERVATIONS, items);
  },
  getEmergencyMode(): boolean {
    return readJson<boolean>(STORAGE_KEYS.EMERGENCY_MODE, false);
  },
  saveEmergencyMode(enabled: boolean): void {
    writeJson(STORAGE_KEYS.EMERGENCY_MODE, enabled);
  },
};
