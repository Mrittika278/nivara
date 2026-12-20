import { AlertTriangle, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { storage } from "../../services/storage";
import type { UrgencyLevel } from "../../types/domain";

const URGENCY_BADGE: Record<UrgencyLevel, string> = {
  Critical: "bg-red-100 text-red-700",
  High: "bg-amber-100 text-amber-800",
  Medium: "bg-sky-100 text-sky-800",
  Low: "bg-emerald-100 text-emerald-800",
};

export default function ShelterNeeds() {
  const requests = storage
    .getRequests()
    .filter((r) => r.status !== "Cancelled" && r.status !== "Fulfilled");
  const shelters = storage.getShelters();
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="breadcrumb">Pages / Shelter Needs (Read-Only)</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Urgent Shelter Needs
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            View current unfulfilled requirements across shelters. Donors cannot
            modify requests or allocate inventory directly.
          </p>
        </div>
        <Link
          to="/donor/donate"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-semibold no-underline"
        >
          Donate to a Centre
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {requests.map((req) => {
          const shelter = shelterMap.get(req.shelterId);
          const pending = Math.max(0, req.requiredQty - req.fulfilledQty);
          return (
            <div
              key={req.id}
              className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#1e3029]">
                    {shelter?.name ?? "Registered Shelter"}
                  </h3>
                  <span className="text-[11px] text-[#6a7d72] inline-flex items-center gap-1">
                    <MapPin size={11} /> {shelter?.city ?? "—"}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                    URGENCY_BADGE[req.urgency]
                  }`}
                >
                  {req.urgency}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#f1f4f2]">
                <span>
                  Needs: <strong>{pending} × {req.itemName}</strong> ({req.category})
                </span>
                <span className="text-[#7c8c83]">Due {req.deadline}</span>
              </div>
              {req.urgency === "Critical" && (
                <p className="text-[11px] text-red-700 inline-flex items-center gap-1">
                  <AlertTriangle size={12} /> Immediate support prioritised
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
