import {
  LayoutDashboard,
  Package,
  Building2,
  ClipboardList,
  Users,
  Truck,
  BrainCircuit,
  ShieldCheck,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Radio,
  Warehouse,
  CalendarClock,
  HeartHandshake,
  Map as MapIcon,
  Briefcase,
} from "lucide-react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { canAccessRoute, useAuth, type UserRole } from "./context/AuthContext";
import NotificationBell from "./components/NotificationBell";
import NivaraLogo from "./components/NivaraLogo";
import RoleDashboard from "./pages/dashboards/RoleDashboard";
import Inventory from "./pages/Inventory";
import Shelters from "./pages/Shelters";
import Requests from "./pages/Requests";
import Volunteers from "./pages/Volunteers";
import Deliveries from "./pages/Deliveries";
import RescueMatch from "./pages/RescueMatch";
import Reservations from "./pages/Reservations";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import CentreDirectory from "./pages/shared/CentreDirectory";
import LiveMapPage from "./pages/shared/LiveMapPage";
import DonorDonate from "./pages/donor/DonorDonate";
import ShelterNeeds from "./pages/donor/ShelterNeeds";
import FutureReservations from "./pages/shelter/FutureReservations";
import VolunteerJobs from "./pages/volunteer/VolunteerJobs";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

function getMenuForRole(role: UserRole): NavItem[] {
  if (role === "Volunteer") {
    return [
      { to: "/", label: "Overview", icon: <LayoutDashboard size={19} />, end: true },
      { to: "/requests", label: "Shelter Requests", icon: <ClipboardList size={19} /> },
      { to: "/inventory", label: "Available Inventory", icon: <Package size={19} /> },
      { to: "/volunteer/jobs", label: "Delivery Jobs", icon: <Briefcase size={19} /> },
      { to: "/deliveries", label: "Active Delivery", icon: <Truck size={19} /> },
    ];
  }

  if (role === "Collection Centre") {
    return [
      { to: "/", label: "Overview", icon: <LayoutDashboard size={19} />, end: true },
      { to: "/inventory", label: "Inventory", icon: <Package size={19} /> },
      { to: "/requests", label: "Shelter Requests", icon: <ClipboardList size={19} /> },
      { to: "/volunteers", label: "Volunteers", icon: <Users size={19} /> },
      { to: "/deliveries", label: "Deliveries & History", icon: <Truck size={19} /> },
      { to: "/reservations", label: "Reservations", icon: <ShieldCheck size={19} /> },
      { to: "/map", label: "Live Delivery Map", icon: <MapIcon size={19} /> },
    ];
  }

  if (role === "Shelter") {
    return [
      { to: "/", label: "Overview", icon: <LayoutDashboard size={19} />, end: true },
      { to: "/centres", label: "Collection Centres", icon: <Warehouse size={19} /> },
      { to: "/requests", label: "Requests", icon: <ClipboardList size={19} /> },
      { to: "/shelter/reservations", label: "Future Reservations", icon: <CalendarClock size={19} /> },
      { to: "/deliveries", label: "Delivery Tracking", icon: <Truck size={19} /> },
    ];
  }

  if (role === "Donor") {
    return [
      { to: "/", label: "Overview", icon: <LayoutDashboard size={19} />, end: true },
      { to: "/centres", label: "Collection Centres", icon: <Warehouse size={19} /> },
      { to: "/donor/needs", label: "Shelter Needs", icon: <Building2 size={19} /> },
      { to: "/donor/donate", label: "Donate & History", icon: <HeartHandshake size={19} /> },
    ];
  }

  // Admin: full system-wide access
  return [
    { to: "/", label: "Overview", icon: <LayoutDashboard size={19} />, end: true },
    { to: "/inventory", label: "Inventory", icon: <Package size={19} /> },
    { to: "/shelters", label: "Shelters", icon: <Building2 size={19} /> },
    { to: "/requests", label: "Requests", icon: <ClipboardList size={19} /> },
    { to: "/volunteers", label: "Volunteers", icon: <Users size={19} /> },
    { to: "/deliveries", label: "Deliveries", icon: <Truck size={19} /> },
    { to: "/rescuematch", label: "RescueMatch", icon: <BrainCircuit size={19} /> },
    { to: "/reservations", label: "Reservations", icon: <ShieldCheck size={19} /> },
    { to: "/analytics", label: "Analytics", icon: <BarChart3 size={19} /> },
    { to: "/map", label: "Live Map", icon: <MapIcon size={19} /> },
  ];
}

function App() {
  const { user, signOut } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Login />;
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `nav-item no-underline ${isActive ? "active" : ""}`;

  const menuItems = getMenuForRole(user.role);

  const guard = (path: string, element: React.ReactNode) =>
    canAccessRoute(user.role, path) ? element : <Navigate to="/" replace />;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <NivaraLogo size={40} variant="light" showText subtitle="RESOURCE NETWORK" />
        </div>

        <p className="menu-label">{user.role.toUpperCase()} MENU</p>

        <nav>
          {menuItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navClass}
            >
              {item.icon} {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/settings" className={navClass}>
            <SettingsIcon size={19} /> Settings
          </NavLink>
          <div className="profile">
            <div className="avatar">{user.name.charAt(0)}</div>
            <div className="flex-1 min-w-0">
              <strong className="truncate block">{user.name}</strong>
              <span className="truncate block">{user.role} · {user.subtitle}</span>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className="text-[#b6d0c3] hover:text-white cursor-pointer shrink-0"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        {/* Global Command Bar */}
        <div className="flex items-center justify-between gap-4 mb-6 pb-4 border-b border-[#e3eae5]">
          <div className="flex items-center gap-2.5 text-xs text-[#566d60]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e4f3e8] text-[#1e6848] font-semibold">
              <Radio size={12} className="animate-pulse" /> Network Live
            </span>
            <span className="hidden sm:inline text-[#8c9c92]">|</span>
            <span className="hidden sm:inline font-medium text-[#294536]">
              {location.pathname === "/"
                ? `${user.role} Overview`
                : location.pathname.replace("/", "").replaceAll("/", " / ").toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gradient-to-r from-[#e4f3e8] to-[#e0f2fe] border border-[#cde3d7] text-[#123c30]">
              {user.role}
            </span>
            <NotificationBell />
          </div>
        </div>

        <Routes>
          <Route path="/" element={<RoleDashboard />} />
          <Route path="/inventory" element={guard("/inventory", <Inventory />)} />
          <Route path="/shelters" element={guard("/shelters", <Shelters />)} />
          <Route path="/requests" element={guard("/requests", <Requests />)} />
          <Route path="/volunteers" element={guard("/volunteers", <Volunteers />)} />
          <Route path="/deliveries" element={guard("/deliveries", <Deliveries />)} />
          <Route path="/rescuematch" element={guard("/rescuematch", <RescueMatch />)} />
          <Route path="/reservations" element={guard("/reservations", <Reservations />)} />
          <Route path="/analytics" element={guard("/analytics", <Analytics />)} />
          <Route path="/centres" element={guard("/centres", <CentreDirectory />)} />
          <Route path="/map" element={guard("/map", <LiveMapPage />)} />
          <Route path="/donor/needs" element={guard("/donor/needs", <ShelterNeeds />)} />
          <Route path="/donor/donate" element={guard("/donor/donate", <DonorDonate />)} />
          <Route path="/shelter/reservations" element={guard("/shelter/reservations", <FutureReservations />)} />
          <Route path="/volunteer/jobs" element={guard("/volunteer/jobs", <VolunteerJobs />)} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
