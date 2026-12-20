import LiveOperationsMap from "../../components/LiveOperationsMap";
import { storage } from "../../services/storage";

export default function LiveMapPage() {
  const assignments = storage.getAssignments();
  const active = assignments.filter((a) => a.status !== "Delivered");
  const shelters = storage.getShelters();
  const volunteers = storage.getVolunteers();

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Live Delivery Map</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Live Delivery &amp; Nearby Network Map
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Track active delivery routes, pickup centres, destination shelters,
          and available volunteers. (Demo GPS simulation until live mobile GPS
          streaming is configured.)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="stat-top"><span>Active deliveries</span></div>
          <h2>{active.length}</h2>
          <small>Moving or awaiting pickup</small>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Registered shelters</span></div>
          <h2>{shelters.length}</h2>
          <small>Tracked on OpenStreetMap</small>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Available volunteers</span></div>
          <h2>{volunteers.filter((v) => v.availability === "Available").length}</h2>
          <small>Ready for dispatch</small>
        </div>
      </div>

      <LiveOperationsMap
        height="520px"
        title="Full-Screen Operations & Courier Tracking Map"
      />
    </div>
  );
}
