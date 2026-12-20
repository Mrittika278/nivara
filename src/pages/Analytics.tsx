import { useState } from "react";
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  CloudRain,
  HeartHandshake,
  Package,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
} from "lucide-react";
import { computeFutureNeedsForecast } from "../services/futureNeeds";
import { pushNotification } from "../services/notifications";
import { generateRescueMatches } from "../services/rescueMatch";
import { storage } from "../services/storage";
import type { UrgencyLevel } from "../types/domain";

type TimePreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "prev_week"
  | "this_month"
  | "prev_month"
  | "this_year"
  | "custom";

function inDateRange(
  iso: string,
  preset: TimePreset,
  customStart: string,
  customEnd: string
): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return true;

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const dayMs = 86_400_000;

  if (preset === "today") return ts >= startOfToday;
  if (preset === "yesterday")
    return ts >= startOfToday - dayMs && ts < startOfToday;
  if (preset === "this_week") return ts >= startOfToday - 7 * dayMs;
  if (preset === "prev_week")
    return ts >= startOfToday - 14 * dayMs && ts < startOfToday - 7 * dayMs;
  if (preset === "this_month")
    return ts >= new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  if (preset === "prev_month") {
    const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const startCurr = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return ts >= startPrev && ts < startCurr;
  }
  if (preset === "this_year")
    return ts >= new Date(now.getFullYear(), 0, 1).getTime();

  // Custom range
  const min = customStart ? new Date(customStart).getTime() : -Infinity;
  const max = customEnd ? new Date(customEnd).getTime() + dayMs : Infinity;
  return ts >= min && ts <= max;
}

export default function Analytics() {
  const [timePreset, setTimePreset] = useState<TimePreset>("this_year");
  const [customStart, setCustomStart] = useState("2026-12-01");
  const [customEnd, setCustomEnd] = useState("2026-12-31");
  const [stateFilter, setStateFilter] = useState("All");
  const [districtFilter, setDistrictFilter] = useState("All");

  const [emergencyMode, setEmergencyMode] = useState(() =>
    storage.getEmergencyMode()
  );

  // Simulated weather scenario controls for Future Needs Prediction
  const [minTempC, setMinTempC] = useState(14);
  const [coldWaveAlert, setColdWaveAlert] = useState(false);
  const [seasonalFactor, setSeasonalFactor] = useState(1.15);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const inventory = storage.getInventory();
  const shelters = storage.getShelters();
  const requests = storage.getRequests();
  const volunteers = storage.getVolunteers();
  const assignments = storage.getAssignments();
  const donations = storage.getDonations();
  const futureReservations = storage.getFutureReservations();

  const districts = Array.from(new Set(shelters.map((s) => s.city)));

  const filteredShelters = shelters.filter((s) => {
    if (stateFilter !== "All" && stateFilter !== "Tamil Nadu") return false;
    if (districtFilter !== "All" && s.city !== districtFilter) return false;
    return true;
  });

  const shelterIds = new Set(filteredShelters.map((s) => s.id));

  const filteredRequests = requests.filter(
    (r) =>
      shelterIds.has(r.shelterId) &&
      inDateRange(r.createdAt, timePreset, customStart, customEnd)
  );

  const filteredInventory = inventory.filter((item) => {
    if (stateFilter !== "All" && stateFilter !== "Tamil Nadu") return false;
    if (
      districtFilter !== "All" &&
      !item.centre.toLowerCase().includes(districtFilter.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const filteredAssignments = assignments.filter(
    (a) =>
      shelterIds.has(a.shelterId) &&
      inDateRange(a.createdAt, timePreset, customStart, customEnd)
  );

  const filteredDonations = donations.filter((d) => {
    const matchesDistrict =
      districtFilter === "All" ||
      d.centreName.toLowerCase().includes(districtFilter.toLowerCase());
    return (
      matchesDistrict &&
      inDateRange(d.createdAt, timePreset, customStart, customEnd)
    );
  });

  const filteredVolunteers = volunteers.filter(
    (v) => districtFilter === "All" || v.city === districtFilter
  );

  const centreCount = new Set(filteredInventory.map((i) => i.centre)).size;
  const totalStock = filteredInventory.reduce((s, i) => s + i.quantity, 0);
  const totalDonationValue = filteredDonations.reduce((s, d) => s + d.amount, 0);
  const activeDeliveries = filteredAssignments.filter(
    (a) => a.status !== "Delivered"
  ).length;
  const completedDeliveries = filteredAssignments.filter(
    (a) => a.status === "Delivered"
  ).length;
  const onlineVolunteers = filteredVolunteers.filter(
    (v) => v.availability !== "Offline"
  ).length;

  const activeReqs = filteredRequests.filter((r) => r.status !== "Cancelled");
  const totalRequired = activeReqs.reduce((s, r) => s + r.requiredQty, 0);
  const totalFulfilled = activeReqs.reduce((s, r) => s + r.fulfilledQty, 0);
  const totalPending = Math.max(0, totalRequired - totalFulfilled);
  const fulfilmentRate =
    totalRequired > 0 ? Math.round((totalFulfilled / totalRequired) * 100) : 0;

  const rescueMatches = generateRescueMatches(
    filteredInventory,
    activeReqs,
    filteredShelters,
    filteredVolunteers
  );

  const forecasts = computeFutureNeedsForecast(
    filteredShelters,
    activeReqs,
    filteredInventory,
    futureReservations,
    { minTempC, coldWaveAlert, seasonalFactor }
  );

  const urgencyLevels: UrgencyLevel[] = ["Critical", "High", "Medium", "Low"];
  const pendingByUrgency = urgencyLevels.map((level) => ({
    level,
    units: activeReqs
      .filter((r) => r.urgency === level)
      .reduce((s, r) => s + Math.max(0, r.requiredQty - r.fulfilledQty), 0),
  }));
  const maxUrgency = Math.max(1, ...pendingByUrgency.map((u) => u.units));

  // Colourful Inventory Category Distribution for SVG Donut Chart
  const catColors: Record<string, string> = {
    Blanket: "#059669",
    Jacket: "#0284c7",
    Food: "#d97706",
    Medicine: "#7c3aed",
    Other: "#64748b",
  };
  const categoryStats = Array.from(
    filteredInventory.reduce((map, item) => {
      map.set(item.category, (map.get(item.category) ?? 0) + item.quantity);
      return map;
    }, new Map<string, number>())
  ).map(([category, qty]) => ({
    category,
    qty,
    color: catColors[category] ?? "#0d9488",
  }));
  const donutTotal = Math.max(
    1,
    categoryStats.reduce((s, c) => s + c.qty, 0)
  );
  const donutSegments = categoryStats.reduce<
    Array<{ category: string; qty: number; color: string; pct: number; offset: number }>
  >((acc, seg) => {
    const prevOffset =
      acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].pct : 0;
    const pct = (seg.qty / donutTotal) * 100;
    acc.push({ ...seg, pct, offset: prevOffset });
    return acc;
  }, []);

  // Delivery pipeline counts
  const deliveryStatuses = [
    { label: "Assigned", color: "#f59e0b" },
    { label: "Picked Up", color: "#0ea5e9" },
    { label: "In Transit", color: "#6366f1" },
    { label: "Delivered", color: "#10b981" },
  ] as const;
  const maxDeliveryCount = Math.max(
    1,
    ...deliveryStatuses.map(
      (st) => filteredAssignments.filter((a) => a.status === st.label).length
    )
  );

  function toggleEmergencyMode() {
    const next = !emergencyMode;
    setEmergencyMode(next);
    storage.saveEmergencyMode(next);
    pushNotification({
      audience: "Admin",
      title: next ? "Emergency Mode Activated" : "Emergency Mode Deactivated",
      message: next
        ? "Critical requests are now prioritised across RescueMatch and centres."
        : "System returned to normal allocation mode.",
      severity: next ? "critical" : "info",
    });
    setAlertBanner(
      next
        ? "Emergency Mode activated: Critical shelter requests prioritised."
        : "Emergency Mode deactivated."
    );
  }

  function handleSendShortageAlerts() {
    const shortages = forecasts.filter((f) => f.projectedShortage > 0);
    if (shortages.length === 0) {
      setAlertBanner("No projected shortages to alert right now.");
      return;
    }
    const top = shortages[0];
    pushNotification({
      audience: "Admin",
      title: `Future Shortage Warning (${shortages.length} item(s))`,
      message: `Simulated forecast flags +${top.projectedShortage} ${top.category} shortage risk at ${top.shelterName} (${top.shortageWindow}).`,
      severity: top.severity === "Critical Shortage" ? "critical" : "info",
    });
    setAlertBanner(
      `Dispatched simulated shortage warning for ${shortages.length} forecast item(s) to Admin & Collection Centres.`
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Emergency Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="breadcrumb">
            Pages / Analytics &amp; Future Needs (Sample Data)
          </span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Admin Analytics &amp; Future Needs
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Time- and location-filtered operational analytics with transparent
            baseline demand forecasting.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleEmergencyMode}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors shrink-0 ${
            emergencyMode
              ? "bg-red-600 hover:bg-red-700 text-white"
              : "bg-[#123c30] hover:bg-[#1b5443] text-white"
          }`}
        >
          <AlertOctagon size={15} />
          {emergencyMode ? "Emergency Mode: ON" : "Activate Emergency Mode"}
        </button>
      </div>

      {alertBanner && (
        <div className="flex items-center justify-between gap-2 bg-[#e4f3e8] border border-[#b9dfc4] text-[#1e6848] rounded-xl px-4 py-2.5 text-xs font-medium">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={15} /> {alertBanner}
          </span>
          <button
            type="button"
            onClick={() => setAlertBanner(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Time & Location Filters */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6a7d72] mr-1">
            Time:
          </span>
          {(
            [
              ["today", "Today"],
              ["yesterday", "Yesterday"],
              ["this_week", "This Week"],
              ["prev_week", "Prev Week"],
              ["this_month", "This Month"],
              ["prev_month", "Prev Month"],
              ["this_year", "This Year"],
              ["custom", "Custom"],
            ] as Array<[TimePreset, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTimePreset(key)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                timePreset === key
                  ? "bg-[#123c30] text-white"
                  : "bg-[#f6f8f7] text-[#4c6156] hover:bg-[#e8eeea]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {timePreset === "custom" && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="border border-[#dfe7e1] rounded-lg px-2.5 py-1.5"
              />
              <span className="text-[#8ca095]">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="border border-[#dfe7e1] rounded-lg px-2.5 py-1.5"
              />
            </>
          )}
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filter by state"
            className="border border-[#dfe7e1] rounded-lg px-2.5 py-1.5 bg-white text-[#294536]"
          >
            <option value="All">All States</option>
            <option value="Tamil Nadu">Tamil Nadu</option>
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            aria-label="Filter by district"
            className="border border-[#dfe7e1] rounded-lg px-2.5 py-1.5 bg-white text-[#294536]"
          >
            <option value="All">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Colourful Gradient KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-emerald-600 to-teal-700">
          <div className="flex items-center justify-between text-xs text-emerald-100"><span>Centres</span><Warehouse size={16} /></div>
          <h2 className="text-2xl font-extrabold mt-2">{centreCount}</h2>
          <small className="text-[11px] text-emerald-100">{totalStock} stock units</small>
        </div>
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-sky-600 to-indigo-700">
          <div className="flex items-center justify-between text-xs text-sky-100"><span>Shelters</span><Building2 size={16} /></div>
          <h2 className="text-2xl font-extrabold mt-2">{filteredShelters.length}</h2>
          <small className="text-[11px] text-sky-100">{activeReqs.length} request(s)</small>
        </div>
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-violet-600 to-purple-700">
          <div className="flex items-center justify-between text-xs text-violet-100"><span>Volunteers</span><Users size={16} /></div>
          <h2 className="text-2xl font-extrabold mt-2">{onlineVolunteers}/{filteredVolunteers.length}</h2>
          <small className="text-[11px] text-violet-100">Online / Total</small>
        </div>
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-amber-500 to-orange-600">
          <div className="flex items-center justify-between text-xs text-amber-100"><span>Donations</span><HeartHandshake size={16} /></div>
          <h2 className="text-xl font-extrabold mt-2">₹{totalDonationValue.toLocaleString("en-IN")}</h2>
          <small className="text-[11px] text-amber-100">{filteredDonations.length} receipt(s)</small>
        </div>
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-cyan-600 to-blue-700">
          <div className="flex items-center justify-between text-xs text-cyan-100"><span>Deliveries</span><Truck size={16} /></div>
          <h2 className="text-2xl font-extrabold mt-2">{completedDeliveries}/{activeDeliveries}</h2>
          <small className="text-[11px] text-cyan-100">Done / Active</small>
        </div>
        <div className="rounded-2xl p-4 text-white shadow-md bg-gradient-to-br from-rose-500 to-pink-600">
          <div className="flex items-center justify-between text-xs text-rose-100"><span>Fulfilment</span><TrendingUp size={16} /></div>
          <h2 className="text-2xl font-extrabold mt-2">{fulfilmentRate}%</h2>
          <small className="text-[11px] text-rose-100">{totalPending} pending units</small>
        </div>
      </div>

      {/* Colourful Charts Row: Donut + Pipeline Bars + Volunteer Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* SVG Donut Chart: Inventory Distribution */}
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#1e3029]">
            Inventory Category Distribution
          </h3>
          <div className="flex items-center gap-5">
            <svg viewBox="0 0 36 36" className="w-28 h-28 shrink-0 -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="#edf2ef"
                strokeWidth="5"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.category}
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="5"
                  strokeDasharray={`${(seg.pct * 87.96) / 100} 87.96`}
                  strokeDashoffset={`${-(seg.offset * 87.96) / 100}`}
                />
              ))}
            </svg>
            <div className="space-y-2 flex-1 text-xs">
              {donutSegments.map((seg) => (
                <div key={seg.category} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ background: seg.color }}
                    />
                    {seg.category}
                  </span>
                  <strong>{seg.qty}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Delivery Pipeline Chart */}
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#1e3029]">
            Delivery Pipeline Breakdown
          </h3>
          {deliveryStatuses.map((st) => {
            const count = filteredAssignments.filter(
              (a) => a.status === st.label
            ).length;
            return (
              <div key={st.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[#1e3029]">{st.label}</span>
                  <strong>{count}</strong>
                </div>
                <div className="h-2.5 bg-[#edf2ef] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.round((count / maxDeliveryCount) * 100)}%`,
                      background: st.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Colourful Volunteer Leaderboard */}
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#1e3029]">
            Top Volunteer Activity
          </h3>
          <div className="space-y-2.5">
            {[...filteredVolunteers]
              .sort((a, b) => b.completedDeliveries - a.completedDeliveries)
              .map((v, idx) => {
                const avatarColors = [
                  "bg-emerald-600",
                  "bg-sky-600",
                  "bg-violet-600",
                  "bg-amber-600",
                ];
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 text-xs bg-[#f8faf8] rounded-xl px-3 py-2 border border-[#edf0ed]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full text-white font-bold text-[11px] flex items-center justify-center shrink-0 ${
                          avatarColors[idx % avatarColors.length]
                        }`}
                      >
                        {v.name.charAt(0)}
                      </span>
                      <div className="truncate">
                        <strong className="block text-[#1e3029] truncate">{v.name}</strong>
                        <span className="text-[10px] text-[#7c8c83]">{v.city} · {v.availability}</span>
                      </div>
                    </div>
                    <span className="font-bold text-emerald-700 shrink-0">
                      {v.completedDeliveries} runs
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Demand by Urgency + RequestMatch Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1e3029]">
              Pending Demand by Priority
            </h3>
            <BarChart3 size={16} className="text-[#1e6848]" />
          </div>
          {pendingByUrgency.map(({ level, units }) => (
            <div key={level} className="space-y-1">
              <div className="flex justify-between text-xs">
                <strong className="text-[#1e3029]">{level}</strong>
                <span className="text-[#566d60]">{units} units</span>
              </div>
              <div className="h-2 bg-[#edf2ef] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    level === "Critical"
                      ? "bg-red-500"
                      : level === "High"
                      ? "bg-amber-500"
                      : level === "Medium"
                      ? "bg-sky-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.round((units / maxUrgency) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1e3029]">
                RequestMatch Overview (Centre &rarr; Shelter Allocations)
              </h3>
              <p className="text-[11px] text-[#7c8c83]">
                Live top matches ranked by urgency, distance, deadline &amp; stock.
              </p>
            </div>
            <Package size={16} className="text-[#1e6848]" />
          </div>
          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>CENTRE</th>
                  <th>SHELTER</th>
                  <th>ITEM</th>
                  <th>QTY</th>
                  <th>URGENCY</th>
                  <th>VOLUNTEER</th>
                  <th>SCORE</th>
                </tr>
              </thead>
              <tbody>
                {rescueMatches.slice(0, 5).map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.inventoryItem.centre}</strong></td>
                    <td>{m.shelter.name}</td>
                    <td>{m.inventoryItem.name}</td>
                    <td><strong>{m.recommendedQty}</strong></td>
                    <td>{m.request.urgency}</td>
                    <td>{m.suggestedVolunteer?.name ?? "Unassigned"}</td>
                    <td><strong>{m.score.total}/100</strong></td>
                  </tr>
                ))}
                {rescueMatches.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-[#7c8c83] py-6">
                      No active RequestMatch proposals for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* UNIQUE FEATURE: FUTURE NEEDS PREDICTION MODULE */}
      <div className="bg-white rounded-2xl border border-[#dfe7e1] p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                <Sparkles size={11} /> Simulated Baseline Forecast (Not Live Weather API / Not Trained ML)
              </span>
            </div>
            <h2 className="text-lg font-bold text-[#1e3029] mt-1">
              Future Needs Prediction &amp; Shortage Warnings
            </h2>
            <p className="text-xs text-[#6a7d72]">
              Transparent formula: <code>ceil((pending + futureHolds) × seasonalFactor × weatherFactor)</code>
            </p>
          </div>

          <button
            type="button"
            onClick={handleSendShortageAlerts}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Bell size={14} /> Send Shortage Alerts
          </button>
        </div>

        {/* Simulated Weather Scenario Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#f8faf8] border border-[#e3eae4] rounded-xl p-4 text-xs">
          <label className="grid gap-1 font-semibold text-[#294536]">
            Simulated Min Temp: {minTempC}°C
            <input
              type="range"
              min={8}
              max={24}
              value={minTempC}
              onChange={(e) => setMinTempC(Number(e.target.value))}
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#294536]">
            Seasonal Demand Factor: {seasonalFactor.toFixed(2)}×
            <input
              type="range"
              min={1}
              max={1.5}
              step={0.05}
              value={seasonalFactor}
              onChange={(e) => setSeasonalFactor(Number(e.target.value))}
            />
          </label>
          <label className="flex items-center gap-2 font-semibold text-[#294536] cursor-pointer">
            <input
              type="checkbox"
              checked={coldWaveAlert}
              onChange={(e) => setColdWaveAlert(e.target.checked)}
            />
            <CloudRain size={15} className="text-sky-700" />
            Cold Wave / Heavy Rain Alert (+35%)
          </label>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>SHELTER / DISTRICT</th>
                <th>CATEGORY</th>
                <th>PREDICTED</th>
                <th>AVAIL STOCK</th>
                <th>SHORTAGE</th>
                <th>WINDOW</th>
                <th>RECOMMENDED ACTION &amp; FORMULA</th>
              </tr>
            </thead>
            <tbody>
              {forecasts.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong className="block text-xs">{f.shelterName}</strong>
                    <span className="text-[11px] text-[#7c8c83]">{f.district}</span>
                  </td>
                  <td>{f.category}</td>
                  <td><strong>{f.predictedDemand}</strong></td>
                  <td>{f.availableNetworkStock}</td>
                  <td>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        f.severity === "Critical Shortage"
                          ? "bg-red-100 text-red-700"
                          : f.severity === "Watch"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-[#e4f3e8] text-[#2c6b42]"
                      }`}
                    >
                      {f.projectedShortage > 0 ? `-${f.projectedShortage}` : "Covered"}
                    </span>
                  </td>
                  <td className="text-xs">{f.shortageWindow}</td>
                  <td className="text-[11px] text-[#566d60]">
                    <div>{f.recommendedAction}</div>
                    <code className="text-[10px] text-[#8ca095]">{f.formulaNote}</code>
                  </td>
                </tr>
              ))}
              {forecasts.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-[#7c8c83] py-6">
                    No active shelter demand to forecast for the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
