import { useEffect, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  User,
  Pencil,
  Trash2,
  PackageOpen,
  X,
  CheckCircle2,
} from "lucide-react";
import LiveOperationsMap from "../components/LiveOperationsMap";
import { storage } from "../services/storage";
import type { EmergencyRequest, Shelter, ShelterStatus } from "../types/domain";
import { Link } from "react-router-dom";

interface ShelterFormState {
  name: string;
  city: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  capacity: string;
  currentOccupancy: string;
  status: ShelterStatus;
}

const EMPTY_FORM: ShelterFormState = {
  name: "",
  city: "",
  address: "",
  contactPerson: "",
  phone: "",
  email: "",
  capacity: "",
  currentOccupancy: "0",
  status: "Active",
};

const STATUS_BADGE: Record<ShelterStatus, string> = {
  Active: "bg-[#e4f3e8] text-[#2c6b42]",
  Full: "bg-[#fff0df] text-[#b47728]",
  Inactive: "bg-[#f1f3f2] text-[#6b7871]",
};

const URGENCY_BADGE: Record<string, string> = {
  Critical: "bg-red-100 text-red-700",
  High: "bg-amber-100 text-amber-800",
  Medium: "bg-sky-100 text-sky-800",
  Low: "bg-emerald-100 text-emerald-800",
};

export default function Shelters() {
  const [shelters, setShelters] = useState<Shelter[]>(() => storage.getShelters());
  const [requests] = useState<EmergencyRequest[]>(() => storage.getRequests());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ShelterStatus>("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ShelterFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);

  useEffect(() => {
    storage.saveShelters(shelters);
  }, [shelters]);

  const selectedShelter =
    shelters.find((s) => s.id === selectedShelterId) ?? null;

  const filteredShelters = shelters.filter((shelter) => {
    const matchesStatus =
      statusFilter === "All" || shelter.status === statusFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${shelter.name} ${shelter.city} ${shelter.address} ${shelter.contactPerson}`
        .toLowerCase()
        .includes(query);
    return matchesStatus && matchesSearch;
  });

  const getShelterRequests = (shelterId: string) =>
    requests.filter(
      (r) => r.shelterId === shelterId && r.status !== "Cancelled"
    );

  const totalPendingUnits = requests
    .filter((r) => r.status !== "Cancelled")
    .reduce((sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty), 0);

  const activeCount = shelters.filter((s) => s.status === "Active").length;

  function openCreateForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEditForm(shelter: Shelter) {
    setEditingId(shelter.id);
    setForm({
      name: shelter.name,
      city: shelter.city,
      address: shelter.address,
      contactPerson: shelter.contactPerson,
      phone: shelter.phone,
      email: shelter.email,
      capacity: String(shelter.capacity),
      currentOccupancy: String(shelter.currentOccupancy),
      status: shelter.status,
    });
    setFormError(null);
    setShowForm(true);
  }

  function handleSaveShelter(e: React.FormEvent) {
    e.preventDefault();
    const capacityNum = Number(form.capacity);
    const occupancyNum = Number(form.currentOccupancy || 0);

    if (
      !form.name.trim() ||
      !form.city.trim() ||
      !form.address.trim() ||
      !form.contactPerson.trim() ||
      !form.phone.trim() ||
      !form.email.trim()
    ) {
      setFormError("Please fill in all required shelter and contact fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError("Please enter a valid contact email address.");
      return;
    }

    if (!Number.isFinite(capacityNum) || capacityNum <= 0) {
      setFormError("Capacity must be a positive number.");
      return;
    }

    if (!Number.isFinite(occupancyNum) || occupancyNum < 0) {
      setFormError("Current occupancy cannot be negative.");
      return;
    }

    if (editingId) {
      setShelters((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? {
                ...s,
                name: form.name.trim(),
                city: form.city.trim(),
                address: form.address.trim(),
                contactPerson: form.contactPerson.trim(),
                phone: form.phone.trim(),
                email: form.email.trim(),
                capacity: capacityNum,
                currentOccupancy: occupancyNum,
                status: form.status,
              }
            : s
        )
      );
    } else {
      const newShelter: Shelter = {
        id: `sh-${Date.now()}`,
        name: form.name.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        capacity: capacityNum,
        currentOccupancy: occupancyNum,
        status: form.status,
        requirements: [],
        createdAt: new Date().toISOString(),
      };
      setShelters((prev) => [newShelter, ...prev]);
    }

    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function handleDeleteShelter(id: string) {
    setShelters((prev) => prev.filter((s) => s.id !== id));
    if (selectedShelterId === id) {
      setSelectedShelterId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="breadcrumb">Pages / Shelters</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Shelter Management
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Register shelters, manage contact details, and monitor shelter-wise
            resource requirements.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 bg-[#1e6848] hover:bg-[#175339] text-white text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer transition-colors"
        >
          <Plus size={17} /> Register shelter
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="stat-top">
            <span>Registered shelters</span>
            <Building2 size={18} />
          </div>
          <h2>{shelters.length}</h2>
          <small>{activeCount} currently active</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Total capacity</span>
            <User size={18} />
          </div>
          <h2>
            {shelters
              .reduce((sum, s) => sum + s.capacity, 0)
              .toLocaleString("en-IN")}
          </h2>
          <small>
            {shelters
              .reduce((sum, s) => sum + s.currentOccupancy, 0)
              .toLocaleString("en-IN")}{" "}
            currently occupied
          </small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Pending requirements</span>
            <PackageOpen size={18} />
          </div>
          <h2>{totalPendingUnits.toLocaleString("en-IN")}</h2>
          <small>Unfulfilled blankets &amp; jackets</small>
        </div>
      </div>

      {/* Interactive Shelter & Collection Network Map */}
      <LiveOperationsMap
        height="340px"
        title="Shelter & Collection Centre Map (Click a shelter pin to inspect needs)"
        focusShelterId={selectedShelterId}
        onSelectShelter={(id) => setSelectedShelterId(id)}
      />

      {/* Register / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSaveShelter}
          className="bg-white rounded-2xl border border-[#e3eae4] p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1e3029]">
                {editingId ? "Edit shelter details" : "Register new shelter"}
              </h3>
              <p className="text-xs text-[#7c8c83]">
                Enter location, capacity, and primary point-of-contact details.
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
              Shelter name *
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Hope Shelter"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              City / District *
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Coimbatore"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Status
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as ShelterStatus })
                }
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                <option value="Active">Active</option>
                <option value="Full">Full</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536] md:col-span-2 lg:col-span-3">
              Full street address *
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street, locality, landmark"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Contact person *
              <input
                value={form.contactPerson}
                onChange={(e) =>
                  setForm({ ...form, contactPerson: e.target.value })
                }
                placeholder="Coordinator full name"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Phone number *
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98422 00000"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Email address *
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contact@shelter.org"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Bed capacity *
              <input
                type="number"
                min={1}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                placeholder="e.g. 120"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Current occupancy
              <input
                type="number"
                min={0}
                value={form.currentOccupancy}
                onChange={(e) =>
                  setForm({ ...form, currentOccupancy: e.target.value })
                }
                placeholder="e.g. 85"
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
              {editingId ? "Update shelter" : "Save shelter"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {(["All", "Active", "Full", "Inactive"] as const).map((status) => (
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

          <div className="flex items-center gap-2 border border-[#e3eae4] rounded-lg px-3 py-2 text-[#82948a]">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shelters, cities, contacts..."
              className="text-sm text-[#1e3029] outline-none w-56 bg-transparent"
            />
          </div>
        </div>

        {/* Shelters Grid + Requirements Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            {filteredShelters.map((shelter) => {
              const shelterReqs = getShelterRequests(shelter.id);
              const pendingCount = shelterReqs.reduce(
                (sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty),
                0
              );
              const occupancyPct = Math.min(
                100,
                Math.round((shelter.currentOccupancy / shelter.capacity) * 100)
              );
              const isSelected = selectedShelter?.id === shelter.id;

              return (
                <div
                  key={shelter.id}
                  className={`rounded-xl border p-4 transition-all ${
                    isSelected
                      ? "border-[#1e6848] bg-[#f8fbf9]"
                      : "border-[#edf0ed] bg-white hover:border-[#cfdcd4]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-base font-bold text-[#1e3029]">
                          {shelter.name}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            STATUS_BADGE[shelter.status]
                          }`}
                        >
                          {shelter.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#6a7d72] flex items-center gap-1">
                        <MapPin size={13} /> {shelter.address} ({shelter.city})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedShelterId(isSelected ? null : shelter.id)
                        }
                        className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#e4f3e8] text-[#1e6848] hover:bg-[#d5ebd9] cursor-pointer"
                      >
                        {isSelected ? "Hide needs" : "View requirements"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(shelter)}
                        className="p-1.5 rounded-lg text-[#566d60] hover:bg-[#f1f5f2] cursor-pointer"
                        title="Edit shelter"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteShelter(shelter.id)}
                        className="p-1.5 rounded-lg text-[#c45b52] hover:bg-red-50 cursor-pointer"
                        title="Delete shelter"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-3 border-t border-[#f1f4f2] text-xs text-[#4a6054]">
                    <div className="flex items-center gap-1.5">
                      <User size={13} className="text-[#7c8c83]" />
                      <span>{shelter.contactPerson}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone size={13} className="text-[#7c8c83]" />
                      <span>{shelter.phone}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail size={13} className="text-[#7c8c83] shrink-0" />
                      <span className="truncate">{shelter.email}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-1 max-w-xs">
                      <span className="text-[#7c8c83]">Occupancy:</span>
                      <div className="flex-1 h-2 bg-[#edf2ef] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1e6848] rounded-full"
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                      <span className="font-semibold text-[#294536]">
                        {shelter.currentOccupancy}/{shelter.capacity}
                      </span>
                    </div>

                    <div className="text-[#566d60]">
                      Pending needs:{" "}
                      <strong className="text-[#1e3029]">
                        {pendingCount} units
                      </strong>{" "}
                      ({shelterReqs.length} request
                      {shelterReqs.length === 1 ? "" : "s"})
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredShelters.length === 0 && (
              <div className="text-center py-10 text-sm text-[#7c8c83] border border-dashed border-[#dfe7e1] rounded-xl">
                No shelters match your search or filter.
              </div>
            )}
          </div>

          {/* Right Panel: Shelter-wise Resource Requirements */}
          <div className="rounded-xl border border-[#e3eae4] bg-[#f8faf8] p-4 h-fit">
            {selectedShelter ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-[#1e6848]">
                      Resource Requirements
                    </span>
                    <h4 className="text-base font-bold text-[#1e3029]">
                      {selectedShelter.name}
                    </h4>
                    <p className="text-xs text-[#6a7d72]">
                      {selectedShelter.city} · {selectedShelter.contactPerson}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedShelterId(null)}
                    className="text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {getShelterRequests(selectedShelter.id).length === 0 ? (
                  <p className="text-xs text-[#7c8c83] py-6 text-center bg-white rounded-lg border border-[#edf0ed]">
                    No active resource requirements recorded for this shelter.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {getShelterRequests(selectedShelter.id).map((req) => {
                      const pending = Math.max(
                        0,
                        req.requiredQty - req.fulfilledQty
                      );
                      const pct = Math.min(
                        100,
                        Math.round((req.fulfilledQty / req.requiredQty) * 100)
                      );
                      return (
                        <div
                          key={req.id}
                          className="bg-white rounded-lg border border-[#edf0ed] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-xs text-[#1e3029]">
                              {req.itemName}
                            </strong>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                URGENCY_BADGE[req.urgency] ??
                                "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {req.urgency}
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px] text-[#6a7d72]">
                            <span>Required: {req.requiredQty}</span>
                            <span>Fulfilled: {req.fulfilledQty}</span>
                            <span className="font-semibold text-[#1e3029]">
                              Pending: {pending}
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#edf2ef] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1e6848] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          {pending === 0 && (
                            <div className="flex items-center gap-1 text-[11px] text-[#2c6b42]">
                              <CheckCircle2 size={12} /> Fulfilled
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <Link
                  to="/requests"
                  className="block text-center text-xs font-medium text-[#1e6848] hover:underline pt-1"
                >
                  Manage in Emergency Requests &rarr;
                </Link>
              </div>
            ) : (
              <div className="text-center py-10 space-y-2">
                <Building2
                  size={28}
                  className="mx-auto text-[#8ca095]"
                />
                <h4 className="text-sm font-semibold text-[#294536]">
                  Shelter Requirements
                </h4>
                <p className="text-xs text-[#7c8c83]">
                  Select &ldquo;View requirements&rdquo; on any shelter to
                  inspect its blanket and jacket needs.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
