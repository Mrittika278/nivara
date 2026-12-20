import { useState } from "react";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardList,
  HeartHandshake,
  Package,
  Truck,
  Warehouse,
} from "lucide-react";
import { Link } from "react-router-dom";
import LiveOperationsMap from "../../components/LiveOperationsMap";
import { useAuth } from "../../context/AuthContext";
import { storage } from "../../services/storage";
import type { VehicleType } from "../../types/domain";
import Dashboard from "../Dashboard";

export default function RoleDashboard() {
  const { user } = useAuth();
  const [online, setOnline] = useState(true);
  const [vehicle, setVehicle] = useState<VehicleType>(
    (user?.vehicleType as VehicleType) || "Van / Pickup"
  );

  if (!user || user.role === "Admin") {
    return <Dashboard />;
  }

  const inventory = storage.getInventory();
  const shelters = storage.getShelters();
  const requests = storage.getRequests().filter((r) => r.status !== "Cancelled");
  const assignments = storage.getAssignments();
  const donations = storage.getDonations();
  const futureReservations = storage.getFutureReservations();

  // VOLUNTEER DASHBOARD
  if (user.role === "Volunteer") {
    const activeDelivery =
      assignments.find((a) => a.status !== "Delivered") ?? null;
    const unassignedCount = assignments.filter(
      (a) => !a.volunteerId && a.status === "Assigned"
    ).length;

    return (
      <div className="space-y-6">
        <section className="welcome">
          <div>
            <span className="eyebrow">VOLUNTEER PORTAL · DEMO MODE</span>
            <h2>Ready to deliver hope, {user.name.split(" ")[0]}.</h2>
            <p>
              Toggle your availability, pick your vehicle, and accept nearby
              shelter delivery jobs.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setOnline(!online)}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                online
                  ? "bg-[#d5f1df] text-[#123c30]"
                  : "bg-white/15 text-white border border-white/25"
              }`}
            >
              ● {online ? "Online & Available" : "Offline"}
            </button>
            <select
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value as VehicleType)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-white text-[#123c30] cursor-pointer"
            >
              <option value="Two-Wheeler">Two-Wheeler</option>
              <option value="Car / Hatchback">Car / Hatchback</option>
              <option value="Van / Pickup">Van / Pickup</option>
              <option value="On Foot">On Foot</option>
            </select>
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="stat-card">
            <div className="stat-top"><span>Open shelter requests</span><ClipboardList size={18} /></div>
            <h2>{requests.filter((r) => r.status !== "Fulfilled").length}</h2>
            <small><Link to="/requests" className="text-[#1e6848] font-medium">View requests &rarr;</Link></small>
          </div>
          <div className="stat-card">
            <div className="stat-top"><span>Unassigned jobs</span><Truck size={18} /></div>
            <h2>{unassignedCount}</h2>
            <small><Link to="/volunteer/jobs" className="text-[#1e6848] font-medium">Browse delivery jobs &rarr;</Link></small>
          </div>
          <div className="stat-card">
            <div className="stat-top"><span>Available stock items</span><Package size={18} /></div>
            <h2>{inventory.reduce((s, i) => s + Math.max(0, i.quantity - (i.reservedQty ?? 0)), 0)}</h2>
            <small><Link to="/inventory" className="text-[#1e6848] font-medium">View centres &rarr;</Link></small>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm">
          <h3 className="text-base font-bold text-[#1e3029] mb-2">
            Current Assigned Delivery
          </h3>
          {activeDelivery ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#f8faf8] border border-[#e3eae4] rounded-xl p-4 text-xs">
              <div>
                <strong className="text-sm text-[#1e3029]">
                  {activeDelivery.quantity} × {activeDelivery.itemName}
                </strong>
                <p className="text-[#566d60] mt-0.5">
                  {activeDelivery.pickupCentre} &rarr; Shelter ID:{" "}
                  {activeDelivery.shelterId} · Status:{" "}
                  <strong>{activeDelivery.status}</strong>
                </p>
              </div>
              <Link
                to="/deliveries"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#1e6848] text-white font-semibold no-underline"
              >
                Update Status <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <p className="text-xs text-[#7c8c83]">
              No active delivery assigned. Visit Delivery Jobs to accept one.
            </p>
          )}
        </div>

        <LiveOperationsMap height="340px" title="Nearby Shelters & Active Delivery Map" />
      </div>
    );
  }

  // COLLECTION CENTRE DASHBOARD
  if (user.role === "Collection Centre") {
    const byCat = (cat: string) =>
      inventory
        .filter((i) => i.category === cat)
        .reduce((s, i) => s + Math.max(0, i.quantity - (i.reservedQty ?? 0)), 0);

    return (
      <div className="space-y-6">
        <section className="welcome">
          <div>
            <span className="eyebrow">COLLECTION CENTRE · {user.subtitle}</span>
            <h2>Manage hub inventory &amp; dispatches.</h2>
            <p>
              Track blankets, jackets, food, and medicines; coordinate
              volunteers; and monitor live deliveries.
            </p>
          </div>
          <div className="welcome-icon"><Warehouse size={34} /></div>
        </section>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="stat-card"><div className="stat-top"><span>Total Inventory</span><Package size={18} /></div><h2>{inventory.reduce((s, i) => s + i.quantity, 0)}</h2><small>All items at hubs</small></div>
          <div className="stat-card"><div className="stat-top"><span>Reserved Stock</span><Warehouse size={18} /></div><h2>{inventory.reduce((s, i) => s + (i.reservedQty ?? 0), 0)}</h2><small>Protected allocations</small></div>
          <div className="stat-card"><div className="stat-top"><span>Active Deliveries</span><Truck size={18} /></div><h2>{assignments.filter((a) => a.status !== "Delivered").length}</h2><small>In progress</small></div>
          <div className="stat-card"><div className="stat-top"><span>Pending Requests</span><ClipboardList size={18} /></div><h2>{requests.filter((r) => r.status !== "Fulfilled").length}</h2><small>Awaiting dispatch</small></div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Blankets", count: byCat("Blanket") },
            { label: "Jackets", count: byCat("Jacket") },
            { label: "Food Kits", count: byCat("Food") },
            { label: "Medicines", count: byCat("Medicine") },
          ].map((c) => (
            <div key={c.label} className="bg-white rounded-xl border border-[#e3eae4] p-4">
              <span className="text-xs text-[#6a7d72]">{c.label} available</span>
              <strong className="block text-xl text-[#1e3029] mt-1">{c.count}</strong>
            </div>
          ))}
        </div>

        <LiveOperationsMap height="360px" title="Active Delivery Map" />
      </div>
    );
  }

  // SHELTER DASHBOARD
  if (user.role === "Shelter") {
    const centreCount = new Set(inventory.map((i) => i.centre)).size;
    return (
      <div className="space-y-6">
        <section className="welcome">
          <div>
            <span className="eyebrow">SHELTER PORTAL · {user.subtitle}</span>
            <h2>Request essentials &amp; track arrivals.</h2>
            <p>
              Browse collection centres, submit urgent requests, schedule 5-day
              future reservations, and track incoming deliveries.
            </p>
          </div>
          <div className="welcome-icon"><Building2 size={34} /></div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="stat-card"><div className="stat-top"><span>Registered Centres</span><Warehouse size={18} /></div><h2>{centreCount}</h2><small><Link to="/centres" className="text-[#1e6848] font-medium">Browse directory &rarr;</Link></small></div>
          <div className="stat-card"><div className="stat-top"><span>Active Requests</span><ClipboardList size={18} /></div><h2>{requests.filter((r) => r.status !== "Fulfilled").length}</h2><small><Link to="/requests" className="text-[#1e6848] font-medium">Manage requests &rarr;</Link></small></div>
          <div className="stat-card"><div className="stat-top"><span>Future Holds</span><CalendarClock size={18} /></div><h2>{futureReservations.filter((f) => f.status !== "Cancelled").length}</h2><small><Link to="/shelter/reservations" className="text-[#1e6848] font-medium">Schedule next 5 days &rarr;</Link></small></div>
          <div className="stat-card"><div className="stat-top"><span>Active Deliveries</span><Truck size={18} /></div><h2>{assignments.filter((a) => a.status !== "Delivered").length}</h2><small><Link to="/deliveries" className="text-[#1e6848] font-medium">Track live &rarr;</Link></small></div>
        </div>

        <LiveOperationsMap height="350px" title="Nearby Collection Centres & Incoming Deliveries" />
      </div>
    );
  }

  // DONOR DASHBOARD
  const myDonations = donations.filter(
    (d) => d.donorEmail.toLowerCase() === user.email.toLowerCase()
  );
  const totalDonated = myDonations.reduce((s, d) => s + d.amount, 0);
  const criticalNeeds = requests.filter(
    (r) => r.urgency === "Critical" && r.status !== "Fulfilled"
  ).length;

  return (
    <div className="space-y-6">
      <section className="welcome">
        <div>
          <span className="eyebrow">DONOR PORTAL · SANDBOX DEMO MODE</span>
          <h2>Thank you for supporting Nivara.</h2>
          <p>
            Discover nearby collection centres, view urgent shelter needs, and
            track your contributions.
          </p>
        </div>
        <Link
          to="/donor/donate"
          className="px-5 py-2.5 rounded-xl bg-[#d5f1df] text-[#123c30] text-sm font-bold no-underline shrink-0"
        >
          Donate Now &rarr;
        </Link>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card"><div className="stat-top"><span>Your Donations</span><HeartHandshake size={18} /></div><h2>₹{totalDonated.toLocaleString("en-IN")}</h2><small>{myDonations.length} sandbox receipt(s)</small></div>
        <div className="stat-card"><div className="stat-top"><span>Collection Centres</span><Warehouse size={18} /></div><h2>{new Set(inventory.map((i) => i.centre)).size}</h2><small><Link to="/centres" className="text-[#1e6848] font-medium">View directory &rarr;</Link></small></div>
        <div className="stat-card"><div className="stat-top"><span>Shelters Registered</span><Building2 size={18} /></div><h2>{shelters.length}</h2><small><Link to="/donor/needs" className="text-[#1e6848] font-medium">View shelter needs &rarr;</Link></small></div>
        <div className="stat-card"><div className="stat-top"><span>Critical Requests</span><ClipboardList size={18} /></div><h2>{criticalNeeds}</h2><small>Urgently seeking support</small></div>
      </div>

      <LiveOperationsMap height="350px" title="Collection Centres & Shelter Needs Map" />
    </div>
  );
}
