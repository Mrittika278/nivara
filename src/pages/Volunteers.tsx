import { useEffect, useState } from "react";
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import LiveOperationsMap from "../components/LiveOperationsMap";
import { storage } from "../services/storage";
import type {
  DeliveryAssignment,
  Shelter,
  VehicleType,
  Volunteer,
  VolunteerAvailability,
} from "../types/domain";

interface VolunteerFormState {
  name: string;
  phone: string;
  email: string;
  city: string;
  vehicleType: VehicleType;
  availability: VolunteerAvailability;
}

const EMPTY_FORM: VolunteerFormState = {
  name: "",
  phone: "",
  email: "",
  city: "",
  vehicleType: "Two-Wheeler",
  availability: "Available",
};

const AVAILABILITY_BADGE: Record<VolunteerAvailability, string> = {
  Available: "bg-[#e4f3e8] text-[#2c6b42]",
  "On Delivery": "bg-[#fff0df] text-[#b47728]",
  Offline: "bg-[#f1f3f2] text-[#6b7871]",
};

export default function Volunteers() {
  const { user } = useAuth();
  const isCentre = user?.role === "Collection Centre";
  const [volunteers, setVolunteers] = useState<Volunteer[]>(() =>
    storage.getVolunteers()
  );
  const [assignments] = useState<DeliveryAssignment[]>(() =>
    storage.getAssignments()
  );
  const [shelters] = useState<Shelter[]>(() => storage.getShelters());

  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "All" | VolunteerAvailability
  >("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<VolunteerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [loggedInVolunteerId, setLoggedInVolunteerId] = useState<string | null>(
    null
  );
  const [loginEmail, setLoginEmail] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string | null>(
    volunteers[0]?.id ?? null
  );

  useEffect(() => {
    storage.saveVolunteers(volunteers);
  }, [volunteers]);

  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  const loggedInVolunteer =
    volunteers.find((v) => v.id === loggedInVolunteerId) ?? null;

  const activeInspectVolunteer =
    loggedInVolunteer ??
    volunteers.find((v) => v.id === selectedVolunteerId) ??
    null;

  const filteredVolunteers = volunteers.filter((v) => {
    const matchesStatus =
      availabilityFilter === "All" || v.availability === availabilityFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${v.name} ${v.city} ${v.email} ${v.vehicleType}`
        .toLowerCase()
        .includes(q);
    return matchesStatus && matchesSearch;
  });

  const availableCount = volunteers.filter(
    (v) => v.availability === "Available"
  ).length;
  const onDeliveryCount = volunteers.filter(
    (v) => v.availability === "On Delivery"
  ).length;
  const totalCompleted = volunteers.reduce(
    (sum, v) => sum + v.completedDeliveries,
    0
  );

  function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.city.trim()
    ) {
      setFormError("Please fill in all required volunteer fields.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError("Please enter a valid email address.");
      return;
    }

    const newVolunteer: Volunteer = {
      id: `vol-${Date.now()}`,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      city: form.city.trim(),
      vehicleType: form.vehicleType,
      availability: form.availability,
      completedDeliveries: 0,
      createdAt: new Date().toISOString(),
    };

    setVolunteers((prev) => [newVolunteer, ...prev]);
    setSelectedVolunteerId(newVolunteer.id);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(false);
  }

  function handleVolunteerLogin(e: React.FormEvent) {
    e.preventDefault();
    const match = volunteers.find(
      (v) => v.email.toLowerCase() === loginEmail.trim().toLowerCase()
    );
    if (!match) {
      setLoginError(
        "No registered volunteer found with that email. Register first or try arjun.menon@volunteer.org."
      );
      return;
    }
    setLoggedInVolunteerId(match.id);
    setSelectedVolunteerId(match.id);
    setLoginEmail("");
    setLoginError(null);
  }

  function handleAvailabilityChange(
    id: string,
    availability: VolunteerAvailability
  ) {
    setVolunteers((prev) =>
      prev.map((v) => (v.id === id ? { ...v, availability } : v))
    );
  }

  function handleDeleteVolunteer(id: string) {
    setVolunteers((prev) => prev.filter((v) => v.id !== id));
    if (loggedInVolunteerId === id) setLoggedInVolunteerId(null);
    if (selectedVolunteerId === id) setSelectedVolunteerId(null);
  }

  function getVolunteerAssignments(volunteerId: string) {
    return assignments.filter((a) => a.volunteerId === volunteerId);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="breadcrumb">Pages / Volunteers</span>
          <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
            Volunteer Management
          </h1>
          <p className="text-xs text-[#7c8c83] mt-1">
            Register volunteers, manage availability &amp; locations, and view
            assigned pickups and deliveries.
          </p>
        </div>
        {!isCentre && (
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM);
              setFormError(null);
              setShowForm(!showForm);
            }}
            className="inline-flex items-center gap-2 bg-[#1e6848] hover:bg-[#175339] text-white text-sm font-medium px-4 py-2.5 rounded-lg cursor-pointer transition-colors"
          >
            <Plus size={17} /> Register volunteer
          </button>
        )}
      </div>

      {/* Volunteer Sign-In Bar (hidden for Collection Centre) */}
      {!isCentre && (
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-4 shadow-sm">
        {loggedInVolunteer ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#e4f3e8] text-[#1e6848] flex items-center justify-center font-bold">
                {loggedInVolunteer.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm text-[#1e3029]">
                    Signed in as {loggedInVolunteer.name}
                  </strong>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      AVAILABILITY_BADGE[loggedInVolunteer.availability]
                    }`}
                  >
                    {loggedInVolunteer.availability}
                  </span>
                </div>
                <p className="text-xs text-[#6a7d72]">
                  {loggedInVolunteer.city} · {loggedInVolunteer.vehicleType} ·{" "}
                  {getVolunteerAssignments(loggedInVolunteer.id).length}{" "}
                  assigned delivery(s)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={loggedInVolunteer.availability}
                onChange={(e) =>
                  handleAvailabilityChange(
                    loggedInVolunteer.id,
                    e.target.value as VolunteerAvailability
                  )
                }
                className="text-xs border border-[#dfe7e1] rounded-lg px-3 py-2 bg-white text-[#294536]"
              >
                <option value="Available">Available</option>
                <option value="On Delivery">On Delivery</option>
                <option value="Offline">Offline</option>
              </select>
              <button
                type="button"
                onClick={() => setLoggedInVolunteerId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-[#dfe7e1] text-[#294536] hover:bg-[#f6f8f7] cursor-pointer"
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleVolunteerLogin}
            className="flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <LogIn size={18} className="text-[#1e6848] shrink-0" />
              <div>
                <strong className="text-xs text-[#1e3029] block">
                  Volunteer Portal Sign-In (Local Preview)
                </strong>
                <span className="text-[11px] text-[#7c8c83]">
                  Enter a volunteer email (e.g.{" "}
                  <code>arjun.menon@volunteer.org</code>) to view personal
                  assignments. Cognito auth arrives in Phase 10.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="volunteer@email.org"
                className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-xs w-56 focus:outline-none focus:border-[#1e6848]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#123c30] text-white text-xs font-medium cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </form>
        )}
        {loginError && (
          <p className="text-xs text-red-700 mt-2">{loginError}</p>
        )}
      </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total volunteers</span>
            <Users size={18} />
          </div>
          <h2>{volunteers.length}</h2>
          <small>Registered in network</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Available now</span>
            <UserCheck size={18} />
          </div>
          <h2>{availableCount}</h2>
          <small>Ready for pickup &amp; delivery</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>On delivery</span>
            <Truck size={18} />
          </div>
          <h2>{onDeliveryCount}</h2>
          <small>Currently active in transit</small>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Completed deliveries</span>
            <CheckCircle2 size={18} />
          </div>
          <h2>{totalCompleted}</h2>
          <small>Cumulative volunteer runs</small>
        </div>
      </div>

      {/* Live Fleet Map */}
      <LiveOperationsMap
        height="320px"
        title="Volunteer Fleet & Active Pickup Routes"
      />

      {/* Registration Form */}
      {showForm && (
        <form
          onSubmit={handleRegister}
          className="bg-white rounded-2xl border border-[#e3eae4] p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#1e3029]">
                Register new volunteer
              </h3>
              <p className="text-xs text-[#7c8c83]">
                Add volunteer contact, city, vehicle capability, and initial
                availability.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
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
              Full name *
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Priya Dharshini"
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
                placeholder="volunteer@org.in"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Base city / location *
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Coimbatore"
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Vehicle type
              <select
                value={form.vehicleType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    vehicleType: e.target.value as VehicleType,
                  })
                }
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                <option value="Two-Wheeler">Two-Wheeler</option>
                <option value="Car / Hatchback">Car / Hatchback</option>
                <option value="Van / Pickup">Van / Pickup</option>
                <option value="On Foot">On Foot</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
              Initial availability
              <select
                value={form.availability}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availability: e.target.value as VolunteerAvailability,
                  })
                }
                className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
              >
                <option value="Available">Available</option>
                <option value="On Delivery">On Delivery</option>
                <option value="Offline">Offline</option>
              </select>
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
              Register volunteer
            </button>
          </div>
        </form>
      )}

      {/* Volunteer Directory & Assignments Panel */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {(["All", "Available", "On Delivery", "Offline"] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAvailabilityFilter(status)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    availabilityFilter === status
                      ? "bg-[#123c30] text-white"
                      : "bg-[#f6f8f7] text-[#4c6156] hover:bg-[#e8eeea]"
                  }`}
                >
                  {status}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2 border border-[#e3eae4] rounded-lg px-3 py-2 text-[#82948a]">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, vehicle..."
              className="text-sm text-[#1e3029] outline-none w-52 bg-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            {filteredVolunteers.map((v) => {
              const assigned = getVolunteerAssignments(v.id);
              const isSelected = activeInspectVolunteer?.id === v.id;

              return (
                <div
                  key={v.id}
                  onClick={() => setSelectedVolunteerId(v.id)}
                  className={`rounded-xl border p-4 cursor-pointer transition-all ${
                    isSelected
                      ? "border-[#1e6848] bg-[#f8fbf9]"
                      : "border-[#edf0ed] bg-white hover:border-[#cfdcd4]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm font-bold text-[#1e3029]">
                          {v.name}
                        </h3>
                        <span
                          className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                            AVAILABILITY_BADGE[v.availability]
                          }`}
                        >
                          {v.availability}
                        </span>
                      </div>
                      <p className="text-xs text-[#6a7d72] flex items-center gap-3 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} /> {v.city}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Truck size={12} /> {v.vehicleType}
                        </span>
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={v.availability}
                        onChange={(e) =>
                          handleAvailabilityChange(
                            v.id,
                            e.target.value as VolunteerAvailability
                          )
                        }
                        className="text-xs border border-[#dfe7e1] rounded-lg px-2.5 py-1.5 bg-white text-[#294536]"
                      >
                        <option value="Available">Available</option>
                        <option value="On Delivery">On Delivery</option>
                        <option value="Offline">Offline</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteVolunteer(v.id)}
                        className="p-1.5 rounded-lg text-[#c45b52] hover:bg-red-50 cursor-pointer"
                        title="Remove volunteer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3 pt-3 border-t border-[#f1f4f2] text-xs text-[#4a6054]">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={12} className="text-[#7c8c83]" /> {v.phone}
                    </span>
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Mail size={12} className="text-[#7c8c83] shrink-0" />{" "}
                      <span className="truncate">{v.email}</span>
                    </span>
                    <span className="text-right sm:text-left">
                      <strong>{assigned.length}</strong> active ·{" "}
                      <strong>{v.completedDeliveries}</strong> completed
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredVolunteers.length === 0 && (
              <div className="text-center py-10 text-sm text-[#7c8c83] border border-dashed border-[#dfe7e1] rounded-xl">
                No volunteers match your search or availability filter.
              </div>
            )}
          </div>

          {/* Assigned Pickups & Deliveries Panel */}
          <div className="rounded-xl border border-[#e3eae4] bg-[#f8faf8] p-4 h-fit">
            {activeInspectVolunteer ? (
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#1e6848]">
                    Assigned Pickups &amp; Deliveries
                  </span>
                  <h4 className="text-base font-bold text-[#1e3029]">
                    {activeInspectVolunteer.name}
                  </h4>
                  <p className="text-xs text-[#6a7d72]">
                    {activeInspectVolunteer.city} ·{" "}
                    {activeInspectVolunteer.vehicleType}
                  </p>
                </div>

                {getVolunteerAssignments(activeInspectVolunteer.id).length ===
                0 ? (
                  <div className="bg-white rounded-lg border border-[#edf0ed] p-6 text-center space-y-1">
                    <Package size={22} className="mx-auto text-[#8ca095]" />
                    <p className="text-xs text-[#7c8c83]">
                      No pickups or deliveries assigned yet.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {getVolunteerAssignments(activeInspectVolunteer.id).map(
                      (task) => {
                        const shelter = shelterMap.get(task.shelterId);
                        return (
                          <div
                            key={task.id}
                            className="bg-white rounded-lg border border-[#edf0ed] p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-xs text-[#1e3029]">
                                {task.quantity} × {task.itemName}
                              </strong>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#e4f3e8] text-[#2c6b42]">
                                {task.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6a7d72]">
                              Pickup: <strong>{task.pickupCentre}</strong>
                            </p>
                            <p className="text-[11px] text-[#6a7d72]">
                              Deliver to:{" "}
                              <strong>
                                {shelter?.name ?? "Shelter"} (
                                {shelter?.city ?? "—"})
                              </strong>
                            </p>
                          </div>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-[#7c8c83]">
                Select a volunteer to inspect their assigned pickups and
                deliveries.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
