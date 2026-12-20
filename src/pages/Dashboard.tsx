import { useState } from "react";
import {
  AlertOctagon,
  Building2,
  Users,
  BrainCircuit,
  ArrowUpRight,
  Clock,
  MapPin,
  HeartHandshake,
  Warehouse,
} from "lucide-react";
import { Link } from "react-router-dom";
import LiveOperationsMap from "../components/LiveOperationsMap";
import { pushNotification } from "../services/notifications";
import { storage } from "../services/storage";

export default function Dashboard() {
  const [emergencyMode, setEmergencyMode] = useState(() =>
    storage.getEmergencyMode()
  );

  const inventory = storage.getInventory();
  const shelters = storage.getShelters();
  const requests = storage.getRequests();
  const volunteers = storage.getVolunteers();
  const assignments = storage.getAssignments();
  const donations = storage.getDonations();
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  const totalBlankets = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const centreCount = new Set(inventory.map((i) => i.centre)).size;
  const activeShelters = shelters.filter((s) => s.status !== "Inactive").length;
  const onlineVolunteers = volunteers.filter(
    (v) => v.availability !== "Offline"
  ).length;
  const completedDeliveries = assignments.filter(
    (a) => a.status === "Delivered"
  ).length;
  const activeDeliveries = assignments.filter(
    (a) => a.status !== "Delivered"
  ).length;
  const totalDonationValue = donations.reduce((sum, d) => sum + d.amount, 0);
  const criticalCount = requests.filter(
    (r) =>
      r.urgency === "Critical" &&
      r.status !== "Cancelled" &&
      r.status !== "Fulfilled"
  ).length;

  function toggleEmergencyMode() {
    const next = !emergencyMode;
    setEmergencyMode(next);
    storage.saveEmergencyMode(next);
    pushNotification({
      audience: "Admin",
      title: next ? "Emergency Mode Activated" : "Emergency Mode Deactivated",
      message: next
        ? `Critical requests (${criticalCount}) are prioritised across centres & volunteers.`
        : "Operations returned to standard priority mode.",
      severity: next ? "critical" : "info",
    });
  }

  const urgentRequests = requests
    .filter(
      (req) =>
        req.status !== "Cancelled" &&
        req.status !== "Fulfilled" &&
        req.requiredQty > req.fulfilledQty
    )
    .map((req) => {
      const shelter = shelterMap.get(req.shelterId);
      return {
        id: req.id,
        shelterName: shelter?.name ?? "Unknown shelter",
        city: shelter?.city ?? "—",
        pendingQty: req.requiredQty - req.fulfilledQty,
        itemName: req.itemName,
        urgency: req.urgency,
      };
    })
    .sort((a, b) => {
      const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
      return rank[a.urgency] - rank[b.urgency];
    })
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <section className="welcome">
        <div>
          <span className="eyebrow">
            {emergencyMode
              ? "⚠ EMERGENCY MODE ACTIVE"
              : "NIVARA ADMIN COMMAND OVERVIEW"}
          </span>
          <h2>Connecting resources, delivering Hope.</h2>
          <p>
            System-wide visibility across {centreCount} collection centres,{" "}
            {activeShelters} shelters, {onlineVolunteers} active volunteers, and{" "}
            {criticalCount} critical request(s).
          </p>
        </div>
        <button
          type="button"
          onClick={toggleEmergencyMode}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 transition-colors ${
            emergencyMode
              ? "bg-red-600 hover:bg-red-700 text-white"
              : "bg-[#d5f1df] hover:bg-white text-[#123c30]"
          }`}
        >
          <AlertOctagon size={16} />
          {emergencyMode ? "Deactivate Emergency Mode" : "Activate Emergency Mode"}
        </button>
      </section>

      <section className="stats">
        <div className="stat-card">
          <div className="stat-top">
            <span>Collection centres</span>
            <Warehouse />
          </div>
          <h2>{centreCount}</h2>
          <small>{totalBlankets.toLocaleString("en-IN")} total inventory units</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Active shelters</span>
            <Building2 />
          </div>
          <h2>{activeShelters}</h2>
          <small>{criticalCount} critical request(s)</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Volunteers (online)</span>
            <Users />
          </div>
          <h2>
            {onlineVolunteers}/{volunteers.length}
          </h2>
          <small>Registered &amp; reachable</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Donations (sandbox)</span>
            <HeartHandshake />
          </div>
          <h2>₹{totalDonationValue.toLocaleString("en-IN")}</h2>
          <small>{donations.length} record(s) · {completedDeliveries} delivered / {activeDeliveries} active</small>
        </div>
      </section>

      <LiveOperationsMap
        height="410px"
        title="Live Relief Network & Moving Couriers"
      />

      <section className="content-grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>Urgent shelter requests</h3>
              <p>Requests that need attention</p>
            </div>
            <Link to="/requests" className="view-link no-underline">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>

          {urgentRequests.map((req) => (
            <div key={req.id} className="request">
              <div className="request-icon">🏠</div>
              <div className="request-info">
                <strong>{req.shelterName}</strong>
                <span>
                  <MapPin size={13} /> {req.city}
                </span>
              </div>
              <div className="request-qty">
                <strong>
                  {req.pendingQty} {req.itemName.toLowerCase()}
                </strong>
                <span className={req.urgency === "Critical" ? "urgent" : "high"}>
                  {req.urgency === "Critical" ? "Critical" : `${req.urgency} priority`}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>RescueMatch</h3>
              <p>Smart resource allocation</p>
            </div>
            <BrainCircuit size={23} />
          </div>
          <div className="match-box">
            <div className="match-symbol">
              <BrainCircuit size={28} />
            </div>
            <h3>Optimise every delivery</h3>
            <p>
              Match available blankets with shelter needs based on urgency and
              delivery feasibility.
            </p>
            <Link
              to="/rescuematch"
              className="inline-flex items-center gap-2 no-underline"
            >
              <button type="button">
                Explore RescueMatch <ArrowUpRight size={16} />
              </button>
            </Link>
          </div>
        </div>
      </section>

      <section className="panel activity-panel">
        <div className="panel-heading">
          <div>
            <h3>Recent activity</h3>
            <p>Latest platform updates</p>
          </div>
          <Clock size={20} />
        </div>
        <div className="activity-row">
          <span className="activity-dot green"></span>
          <div>
            <strong>New inventory added</strong>
            <p>120 blankets added at Central Collection Centre</p>
          </div>
          <small>10 min ago</small>
        </div>
        <div className="activity-row">
          <span className="activity-dot orange"></span>
          <div>
            <strong>New shelter request</strong>
            <p>Hope Shelter requested 80 blankets</p>
          </div>
          <small>35 min ago</small>
        </div>
      </section>

      <footer>© 2026 NIVARA · Connecting resources, delivering Hope.</footer>
    </div>
  );
}
