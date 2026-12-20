import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { pushNotification } from "../services/notifications";
import { storage } from "../services/storage";
import type {
  EmergencyRequest,
  ItemCategory,
  RequestStatus,
  Shelter,
  UrgencyLevel,
} from "../types/domain";

interface RequestFormState {
  shelterId: string;
  category: ItemCategory;
  itemName: string;
  requiredQty: string;
  fulfilledQty: string;
  urgency: UrgencyLevel;
  deadline: string;
  notes: string;
}

const DEFAULT_DEADLINE = () => {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  return date.toISOString().split("T")[0];
};

const EMPTY_FORM = (firstShelterId: string): RequestFormState => ({
  shelterId: firstShelterId,
  category: "Blanket",
  itemName: "Winter Blankets",
  requiredQty: "",
  fulfilledQty: "0",
  urgency: "High",
  deadline: DEFAULT_DEADLINE(),
  notes: "",
});

const URGENCY_BADGE: Record<UrgencyLevel, string> = {
  Critical: "bg-red-100 text-red-700",
  High: "bg-amber-100 text-amber-800",
  Medium: "bg-sky-100 text-sky-800",
  Low: "bg-emerald-100 text-emerald-800",
};

const STATUS_BADGE: Record<RequestStatus, string> = {
  Pending: "bg-[#fff0df] text-[#b47728]",
  "Partially Fulfilled": "bg-sky-100 text-sky-800",
  Fulfilled: "bg-[#e4f3e8] text-[#2c6b42]",
  Cancelled: "bg-[#f1f3f2] text-[#6b7871]",
};

function computeStatus(requiredQty: number, fulfilledQty: number): RequestStatus {
  if (fulfilledQty >= requiredQty) return "Fulfilled";
  if (fulfilledQty > 0) return "Partially Fulfilled";
  return "Pending";
}

export default function Requests() {
  const { user } = useAuth();
  const canCreateRequest = user?.role === "Shelter" || user?.role === "Admin";
  const [requests, setRequests] = useState<EmergencyRequest[]>(() =>
    storage.getRequests()
  );
  const [shelters] = useState<Shelter[]>(() => storage.getShelters());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | RequestStatus>("All");
  const [urgencyFilter, setUrgencyFilter] = useState<"All" | UrgencyLevel>("All");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RequestFormState>(() =>
    EMPTY_FORM(shelters[0]?.id ?? "")
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    storage.saveRequests(requests);
  }, [requests]);

  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  const activeRequests = requests.filter(
    (r) => r.status !== "Cancelled" && r.status !== "Fulfilled"
  );
  const criticalCount = activeRequests.filter(
    (r) => r.urgency === "Critical"
  ).length;
  const totalPendingUnits = requests
    .filter((r) => r.status !== "Cancelled")
    .reduce((sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty), 0);
  const fulfilledCount = requests.filter((r) => r.status === "Fulfilled").length;

  const filteredRequests = requests.filter((req) => {
    const shelter = shelterMap.get(req.shelterId);
    const matchesStatus = statusFilter === "All" || req.status === statusFilter;
    const matchesUrgency =
      urgencyFilter === "All" || req.urgency === urgencyFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${req.itemName} ${req.category} ${shelter?.name ?? ""} ${
        shelter?.city ?? ""
      } ${req.notes ?? ""}`
        .toLowerCase()
        .includes(q);
    return matchesStatus && matchesUrgency && matchesSearch;
  });

  function openCreateForm() {
    setEditingId(null);
    setForm(EMPTY_FORM(shelters[0]?.id ?? ""));
    setFormError(null);
    setShowForm(true);
  }

  function openEditForm(req: EmergencyRequest) {
    setEditingId(req.id);
    setForm({
      shelterId: req.shelterId,
      category: req.category,
      itemName: req.itemName,
      requiredQty: String(req.requiredQty),
      fulfilledQty: String(req.fulfilledQty),
      urgency: req.urgency,
      deadline: req.deadline,
      notes: req.notes ?? "",
    });
    setFormError(null);
    setShowForm(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const requiredNum = Number(form.requiredQty);
    const fulfilledNum = Number(form.fulfilledQty || 0);

    if (!form.shelterId) {
      setFormError("Please select a registered shelter.");
      return;
    }
    if (!form.itemName.trim()) {
      setFormError("Please enter an item name.");
      return;
    }
    if (!Number.isFinite(requiredNum) || requiredNum <= 0) {
      setFormError("Required quantity must be greater than 0.");
      return;
    }
    if (!Number.isFinite(fulfilledNum) || fulfilledNum < 0) {
      setFormError("Fulfilled quantity cannot be negative.");
      return;
    }
    if (fulfilledNum > requiredNum) {
      setFormError("Fulfilled quantity cannot exceed required quantity.");
      return;
    }
    if (!form.deadline) {
      setFormError("Please select a target deadline.");
      return;
    }

    const now = new Date().toISOString();

    if (editingId) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === editingId
            ? {
                ...r,
                shelterId: form.shelterId,
                category: form.category,
                itemName: form.itemName.trim(),
                requiredQty: requiredNum,
                fulfilledQty: fulfilledNum,
                urgency: form.urgency,
                deadline: form.deadline,
                notes: form.notes.trim() || undefined,
                status:
                  r.status === "Cancelled"
                    ? "Cancelled"
                    : computeStatus(requiredNum, fulfilledNum),
                updatedAt: now,
              }
            : r
        )
      );
    } else {
      const newReq: EmergencyRequest = {
        id: `req-${Date.now()}`,
        shelterId: form.shelterId,
        category: form.category,
        itemName: form.itemName.trim(),
        requiredQty: requiredNum,
        fulfilledQty: fulfilledNum,
        urgency: form.urgency,
        deadline: form.deadline,
        notes: form.notes.trim() || undefined,
        status: computeStatus(requiredNum, fulfilledNum),
        createdAt: now,
        updatedAt: now,
      };
      setRequests((prev) => [newReq, ...prev]);
      if (newReq.urgency === "Critical") {
        const shelter = shelterMap.get(newReq.shelterId);
        pushNotification({
          audience: "Admin",
          title: "Critical Shelter Request",
          message: `${shelter?.name ?? "Shelter"} (${
            shelter?.city ?? "—"
          }) urgently requested ${newReq.requiredQty} × ${newReq.itemName}.`,
          severity: "critical",
        });
      }
    }

    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  }

  function handleCancelRequest(id: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: "Cancelled", updatedAt: new Date().toISOString() }
          : r
      )
    );
  }

  function handleReopenRequest(id: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: computeStatus(r.requiredQty, r.fulfilledQty),
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="breadcrumb">Pages / Emergency Requests</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Emergency Request Management
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Submit shelter blanket &amp; jacket requests, set urgency and
            deadlines, and track fulfilled vs. pending quantities.
          </p>
        </div>
        {canCreateRequest && (
          <button
            type="button"
            onClick={openCreateForm}
            disabled={shelters.length === 0}
            className="inline-flex items-center gap-2 bg-[#1e6848] hover:bg-[#175339] disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            <Plus size={17} /> New request
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-top">
            <span>Active requests</span>
            <ClipboardList size={18} />
          </div>
          <h2>{activeRequests.length}</h2>
          <small>Open or partially fulfilled</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Critical urgency</span>
            <AlertTriangle size={18} />
          </div>
          <h2>{criticalCount}</h2>
          <small>Immediate attention required</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Pending units</span>
            <Package size={18} />
          </div>
          <h2>{totalPendingUnits.toLocaleString("en-IN")}</h2>
          <small>Remaining blankets &amp; jackets</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Fulfilled requests</span>
            <CheckCircle2 size={18} />
          </div>
          <h2>{fulfilledCount}</h2>
          <small>Completed deliveries</small>
        </div>
      </div>

      {/* Create / Update Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-[#e3eae4] p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1e3029]">
                {editingId ? "Update emergency request" : "Create emergency request"}
              </h3>
              <p className="text-xs text-[#7c8c83]">
                Specify the shelter, required items, urgency level, and target
                deadline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
              aria-label="Close form"
            >
              <X size={18} />
            </button>
          </div>

          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Shelter *
              <select
                value={form.shelterId}
                onChange={(e) => setForm({ ...form, shelterId: e.target.value })}
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                {shelters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Category *
              <select
                value={form.category}
                onChange={(e) => {
                  const category = e.target.value as ItemCategory;
                  setForm({
                    ...form,
                    category,
                    itemName:
                      category === "Blanket"
                        ? "Winter Blankets"
                        : "Winter Jackets",
                  });
                }}
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                <option value="Blanket">Blanket</option>
                <option value="Jacket">Jacket</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Item name *
              <input
                value={form.itemName}
                onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                placeholder="e.g. Woollen Blankets"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Required quantity *
              <input
                type="number"
                min={1}
                value={form.requiredQty}
                onChange={(e) =>
                  setForm({ ...form, requiredQty: e.target.value })
                }
                placeholder="e.g. 80"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Fulfilled quantity
              <input
                type="number"
                min={0}
                value={form.fulfilledQty}
                onChange={(e) =>
                  setForm({ ...form, fulfilledQty: e.target.value })
                }
                placeholder="0"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Urgency *
              <select
                value={form.urgency}
                onChange={(e) =>
                  setForm({ ...form, urgency: e.target.value as UrgencyLevel })
                }
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Target deadline *
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536] md:col-span-2">
              Notes (optional)
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Size preferences, weather alert, or delivery instructions"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm border border-[#dfe7e1] rounded-lg bg-white text-[#294536] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white font-medium cursor-pointer"
            >
              {editingId ? "Update request" : "Submit request"}
            </button>
          </div>
        </form>
      )}

      {/* Filters & Requests Table */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                "All",
                "Pending",
                "Partially Fulfilled",
                "Fulfilled",
                "Cancelled",
              ] as const
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                  statusFilter === status
                    ? "bg-[#123c30] text-white"
                    : "bg-[#f6f8f7] text-[#4c6156] hover:bg-[#e8eeea]"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={urgencyFilter}
              onChange={(e) =>
                setUrgencyFilter(e.target.value as "All" | UrgencyLevel)
              }
              className="text-xs border border-[#e3eae4] rounded-lg px-3 py-2 bg-white text-[#294536] outline-none"
            >
              <option value="All">All urgencies</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <div className="flex items-center gap-2 border border-[#e3eae4] rounded-lg px-3 py-2 text-[#82948a]">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search shelter, item, notes..."
                className="text-sm text-[#1e3029] outline-none w-48 bg-transparent"
              />
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>SHELTER</th>
                <th>ITEM &amp; CATEGORY</th>
                <th>URGENCY</th>
                <th>DEADLINE</th>
                <th>FULFILMENT</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((req) => {
                const shelter = shelterMap.get(req.shelterId);
                const pendingQty = Math.max(0, req.requiredQty - req.fulfilledQty);
                const pct = Math.min(
                  100,
                  Math.round((req.fulfilledQty / req.requiredQty) * 100)
                );

                return (
                  <tr key={req.id}>
                    <td>
                      <strong className="block text-xs">
                        {shelter?.name ?? "Unknown shelter"}
                      </strong>
                      <span className="text-[11px] text-[#7c8c83]">
                        {shelter?.city ?? "—"}
                      </span>
                    </td>
                    <td>
                      <strong className="block text-xs">{req.itemName}</strong>
                      <span className="text-[11px] text-[#7c8c83]">
                        {req.category}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                          URGENCY_BADGE[req.urgency]
                        }`}
                      >
                        {req.urgency}
                      </span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-xs text-[#294536]">
                        <Calendar size={12} className="text-[#7c8c83]" />
                        {req.deadline}
                      </span>
                    </td>
                    <td>
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#2c6b42] font-medium">
                            {req.fulfilledQty} / {req.requiredQty}
                          </span>
                          <span className="text-[#7c8c83]">
                            {pendingQty} pending
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#edf2ef] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1e6848] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                          STATUS_BADGE[req.status]
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        {req.status !== "Cancelled" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(req)}
                              className="p-1.5 rounded-lg text-[#566d60] hover:bg-[#f1f5f2] cursor-pointer"
                              title="Update request"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelRequest(req.id)}
                              className="p-1.5 rounded-lg text-[#c45b52] hover:bg-red-50 cursor-pointer"
                              title="Cancel request"
                            >
                              <XCircle size={15} />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReopenRequest(req.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1e6848] hover:underline cursor-pointer"
                            title="Reopen request"
                          >
                            <RotateCcw size={13} /> Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-[#7c8c83] py-8">
                    No emergency requests match your filters.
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
