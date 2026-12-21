import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  HeartHandshake,
  Lock,
  LogIn,
  Shield,
  ShieldCheck,
  Truck,
  UserPlus,
  Warehouse,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import NivaraLogo from "../components/NivaraLogo";
import {
  DEMO_ACCOUNTS,
  useAuth,
  type UserRole,
} from "../context/AuthContext";

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  short: string;
  icon: React.ReactNode;
}> = [
    {
      role: "Collection Centre",
      label: "Collection Centre",
      short: "Centre",
      icon: <Warehouse size={15} />,
    },
    {
      role: "Shelter",
      label: "Shelter",
      short: "Shelter",
      icon: <Building2 size={15} />,
    },
    {
      role: "Volunteer",
      label: "Volunteer / Delivery Personnel",
      short: "Volunteer",
      icon: <Truck size={15} />,
    },
    {
      role: "Donor",
      label: "Donor",
      short: "Donor",
      icon: <HeartHandshake size={15} />,
    },
    {
      role: "Admin",
      label: "Admin",
      short: "Admin",
      icon: <Shield size={15} />,
    },
  ];

// Authentic uploaded humanitarian donation banner photo
const HERO_PHOTO_URL = `${import.meta.env.BASE_URL}nivara-hero.jpg`;

export default function Login() {
  const { signInAsDemo, loginWithCredentials, registerAccount, isCognitoConfigured } =
    useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [selectedRole, setSelectedRole] = useState<UserRole>("Collection Centre");
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Registration state
  const [orgName, setOrgName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("");
  const [stateName, setStateName] = useState("Tamil Nadu");
  const [district, setDistrict] = useState("");
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState("");
  const [vehicleType, setVehicleType] = useState("Two-Wheeler");
  const [vehicleReg, setVehicleReg] = useState("");
  const [adminInviteCode, setAdminInviteCode] = useState("");

  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function switchMode(next: "login" | "register") {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  }

  function handleUseGeolocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser. Enter location manually.");
      return;
    }
    setGeoLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation(
          `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
        );
        setGeoLoading(false);
      },
      () => {
        setError("Location permission denied. Please enter your location manually.");
        setGeoLoading(false);
      },
      { timeout: 6000 }
    );
  }

  function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const result = loginWithCredentials(loginEmail, loginPassword);
    if (!result.ok) {
      setError(result.error ?? "Login failed.");
      return;
    }
    navigate("/");
  }

  function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (selectedRole === "Collection Centre") {
      if (!orgName.trim() || !name.trim() || !phone.trim() || !address.trim() || !stateName.trim() || !district.trim()) {
        setError("Please fill in all required Collection Centre fields.");
        return;
      }
    } else if (selectedRole === "Shelter") {
      if (!orgName.trim() || !name.trim() || !phone.trim() || !address.trim() || !stateName.trim() || !district.trim() || !capacity || Number(capacity) <= 0) {
        setError("Please fill in all required Shelter fields including a valid capacity.");
        return;
      }
    } else if (selectedRole === "Volunteer") {
      if (!name.trim() || !phone.trim() || !address.trim()) {
        setError("Please fill in all required Volunteer fields.");
        return;
      }
    } else if (selectedRole === "Donor") {
      if (!name.trim() || !phone.trim() || !address.trim()) {
        setError("Please fill in all required Donor fields.");
        return;
      }
    } else if (selectedRole === "Admin") {
      if (!name.trim() || !adminInviteCode.trim()) {
        setError("Admin registration requires a full name and a valid invitation code.");
        return;
      }
    }

    const result = registerAccount({
      role: selectedRole,
      email,
      password,
      name,
      phone,
      address,
      state: stateName,
      district,
      location: location || district || address,
      organizationName: orgName || undefined,
      capacity: capacity ? Number(capacity) : undefined,
      vehicleType: selectedRole === "Volunteer" ? vehicleType : undefined,
      vehicleRegistration:
        selectedRole === "Volunteer" ? vehicleReg || undefined : undefined,
      adminInviteCode: selectedRole === "Admin" ? adminInviteCode : undefined,
    });

    if (!result.ok) {
      setError(result.error ?? "Registration failed.");
      return;
    }

    setLoginEmail(email.trim());
    setLoginPassword("");
    setMode("login");
    setSuccessMsg(
      `${selectedRole} account created for ${email.trim()}. Sign in with your password to continue.`
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f5] grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT SIDE: Authentic Humanitarian Hero & Nivara Branding */}
      <div className="relative lg:col-span-6 min-h-[380px] lg:min-h-screen overflow-hidden flex flex-col justify-between p-8 sm:p-12 text-white bg-neutral-900">
        <img
          src={HERO_PHOTO_URL}
          alt="Volunteers distributing blankets and essential supplies at a community shelter"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Minimal neutral scrim only at edges for readable white text (no green tint) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.68) 100%)",
          }}
        />

        {/* Minimal transparent spacer — keeps photo completely natural & un-tinted */}
        <div className="relative z-10 inline-flex w-fit rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 px-4 py-2.5 shadow-lg">
          <NivaraLogo
            size={42}
            variant="light"
            showText
            subtitle="HUMANITARIAN RESOURCE NETWORK"
          />
        </div>

        {/* Bottom Editorial Copy inside frosted high-contrast card */}
        <div className="relative z-10 max-w-lg mt-12 lg:mt-0 rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 p-6 shadow-2xl space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b9e6c9] bg-white/10 border border-white/20 px-3 py-1 rounded-full">
            Intelligent Humanitarian Relief
          </span>

          <h1 className="text-3xl sm:text-4xl xl:text-[40px] font-extrabold leading-[1.12] tracking-tight text-white">
            Connecting resources, delivering Hope.
          </h1>

          <p className="text-sm sm:text-[15px] text-neutral-100 leading-relaxed">
            Nivara unites donors, collection centres, shelters, and volunteer
            couriers on one conflict-free platform—coordinating urgent needs,
            atomic stock reservations, and verified last-mile deliveries.
          </p>

          <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-white">
            <span className="px-3 py-1.5 rounded-lg bg-white/15 border border-white/20">
              5 Role Portals
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-white/15 border border-white/20">
              Conflict-Free Sync
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-white/15 border border-white/20">
              OpenStreetMap Live Routing
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE: Modern Switchable Auth Card */}
      <div className="lg:col-span-6 flex items-center justify-center p-5 sm:p-8 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-xl bg-white rounded-3xl border border-[#e1e9e3] shadow-[0_14px_40px_rgba(18,60,48,0.07)] p-6 sm:p-8 space-y-5">
          {/* Development Mode Notice */}
          <div className="flex items-center justify-between gap-2 bg-[#f5faf7] border border-[#d6e7dc] rounded-xl px-3.5 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1e6848]">
              <ShieldCheck size={14} />
              {isCognitoConfigured
                ? "Amazon Cognito Connected"
                : "Development Auth Mode (Cognito-Ready)"}
            </span>
            <span className="text-[#6a7d72]">5-Role RBAC</span>
          </div>

          {/* Switchable Tabs */}
          <div className="grid grid-cols-2 bg-[#f2f6f3] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${mode === "login"
                  ? "bg-white text-[#123c30] shadow-sm"
                  : "text-[#63786c] hover:text-[#123c30]"
                }`}
            >
              <LogIn size={15} /> Login
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${mode === "register"
                  ? "bg-white text-[#123c30] shadow-sm"
                  : "text-[#63786c] hover:text-[#123c30]"
                }`}
            >
              <UserPlus size={15} /> Create Account
            </button>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="text-xs text-[#1e6848] bg-[#e4f3e8] border border-[#b9dfc4] rounded-xl px-3.5 py-2.5 flex items-start gap-2">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* LOGIN PANEL */}
          {mode === "login" ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#142820]">
                  Welcome back to Nivara
                </h2>
                <p className="text-xs text-[#6a7d72] mt-1">
                  Sign in with your email and password to access your role
                  dashboard.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
                  Email address
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@nivara.org"
                    className="px-3.5 py-2.5 border border-[#dce5de] rounded-xl text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
                  Password
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 pr-10 border border-[#dce5de] rounded-xl text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#123c30] hover:bg-[#1b5443] text-white text-sm font-semibold py-2.5 rounded-xl cursor-pointer transition-colors"
                >
                  <Lock size={15} /> Sign in
                </button>
              </form>

              {/* Quick Dev Sign-In for all 5 roles */}
              <div className="pt-4 border-t border-[#edf2ef] space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-[#6a7d72]">
                    Quick Dev Sign-In (Demo Accounts)
                  </span>
                  <span className="text-[#8ca095]">pw: nivara123</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.id}
                      type="button"
                      onClick={() => {
                        signInAsDemo(acct);
                        navigate("/");
                      }}
                      className="text-left px-3 py-2 rounded-xl border border-[#e3eae5] hover:border-[#1e6848] hover:bg-[#f6fbf8] transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs text-[#1e3029] truncate">
                          {acct.role}
                        </strong>
                        <span className="text-[10px] text-[#1e6848] font-medium shrink-0">
                          Enter &rarr;
                        </span>
                      </div>
                      <span className="text-[11px] text-[#7c8c83] block truncate">
                        {acct.email}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* CREATE ACCOUNT PANEL */
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#142820]">
                  Create your Nivara account
                </h2>
                <p className="text-xs text-[#6a7d72] mt-1">
                  Select your role to complete the tailored registration form.
                </p>
              </div>

              {/* 5 Role Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {ROLE_OPTIONS.map((opt) => {
                  const active = selectedRole === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => {
                        setSelectedRole(opt.role);
                        setError(null);
                      }}
                      className={`flex flex-col items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all ${active
                          ? "border-[#123c30] bg-[#123c30] text-white shadow-sm"
                          : "border-[#e3eae5] bg-[#f8faf8] text-[#4c6156] hover:border-[#bfd2c6]"
                        }`}
                    >
                      {opt.icon}
                      <span className="leading-tight text-center">
                        {opt.short}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedRole === "Admin" && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                  <strong className="block">
                    Restricted Administrator Registration
                  </strong>
                  <p className="text-[11px] leading-relaxed">
                    Public administrator registration is disabled for security.
                    In production, admins are pre-provisioned in Amazon Cognito.
                    Enter a valid invitation code below to proceed in dev mode.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Role-specific org/centre/shelter name */}
                {selectedRole === "Collection Centre" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                    Centre name *
                    <input
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. Coimbatore Relief Hub"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                {selectedRole === "Shelter" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                    Shelter name *
                    <input
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. Hope Shelter"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                  {selectedRole === "Collection Centre"
                    ? "Manager name *"
                    : selectedRole === "Shelter"
                      ? "Representative name *"
                      : selectedRole === "Donor"
                        ? "Full name / Organisation *"
                        : "Full name *"}
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      selectedRole === "Donor"
                        ? "Name or organisation"
                        : "Full name"
                    }
                    className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                  />
                </label>

                {selectedRole !== "Admin" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                    Contact number *
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98422 00000"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                  Email address *
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@organization.org"
                    className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                  />
                </label>

                <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                  Password *
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                  />
                </label>

                {selectedRole === "Admin" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536] sm:col-span-2">
                    Administrator invitation code *
                    <input
                      value={adminInviteCode}
                      onChange={(e) => setAdminInviteCode(e.target.value)}
                      placeholder="Required invitation code"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                {selectedRole !== "Admin" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536] sm:col-span-2">
                    Address *
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street, locality, landmark"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                {(selectedRole === "Collection Centre" ||
                  selectedRole === "Shelter") && (
                    <>
                      <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                        State *
                        <input
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          placeholder="e.g. Tamil Nadu"
                          className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                        District *
                        <input
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="e.g. Coimbatore"
                          className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                        />
                      </label>
                    </>
                  )}

                {selectedRole === "Shelter" && (
                  <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                    Shelter capacity *
                    <input
                      type="number"
                      min={1}
                      value={capacity}
                      onChange={(e) => setCapacity(e.target.value)}
                      placeholder="e.g. 120"
                      className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                    />
                  </label>
                )}

                {selectedRole === "Volunteer" && (
                  <>
                    <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                      Vehicle type *
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value)}
                        className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal bg-white focus:outline-none focus:border-[#1e6848]"
                      >
                        <option value="Two-Wheeler">Two-Wheeler</option>
                        <option value="Car / Hatchback">Car / Hatchback</option>
                        <option value="Van / Pickup">Van / Pickup</option>
                        <option value="On Foot">On Foot</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-[#294536]">
                      Vehicle registration (optional)
                      <input
                        value={vehicleReg}
                        onChange={(e) => setVehicleReg(e.target.value)}
                        placeholder="e.g. TN 38 AB 1234"
                        className="px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                      />
                    </label>
                  </>
                )}

                {(selectedRole === "Collection Centre" ||
                  selectedRole === "Shelter" ||
                  selectedRole === "Volunteer") && (
                    <label className="grid gap-1 text-xs font-semibold text-[#294536] sm:col-span-2">
                      Location (City / Coordinates)
                      <div className="flex gap-2">
                        <input
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="e.g. Coimbatore or 11.0168, 76.9558"
                          className="flex-1 px-3 py-2 border border-[#dce5de] rounded-lg text-sm font-normal focus:outline-none focus:border-[#1e6848]"
                        />
                        <button
                          type="button"
                          onClick={handleUseGeolocation}
                          disabled={geoLoading}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#dce5de] bg-[#f8faf8] hover:bg-[#edf3ef] text-xs font-medium text-[#1e6848] cursor-pointer shrink-0"
                          title="Use browser location (with permission)"
                        >
                          <Crosshair size={14} />
                          {geoLoading ? "..." : "GPS"}
                        </button>
                      </div>
                    </label>
                  )}
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#1e6848] hover:bg-[#175339] text-white text-sm font-semibold py-2.5 rounded-xl cursor-pointer transition-colors"
              >
                <UserPlus size={15} /> Create {selectedRole} Account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
