/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from "react";

export type UserRole =
  | "Collection Centre"
  | "Shelter"
  | "Volunteer"
  | "Donor"
  | "Admin";

export const ALL_ROLES: UserRole[] = [
  "Collection Centre",
  "Shelter",
  "Volunteer",
  "Donor",
  "Admin",
];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  subtitle: string;
  phone?: string;
  address?: string;
  state?: string;
  district?: string;
  location?: string;
  organizationName?: string;
  capacity?: number;
  vehicleType?: string;
  vehicleRegistration?: string;
  authMode: "dev-local" | "cognito";
}

interface StoredDevAccount extends AuthUser {
  passwordHash: string;
}

export interface RegisterPayload {
  role: UserRole;
  email: string;
  password: string;
  name: string;
  phone?: string;
  address?: string;
  state?: string;
  district?: string;
  location?: string;
  organizationName?: string;
  capacity?: number;
  vehicleType?: string;
  vehicleRegistration?: string;
  adminInviteCode?: string;
}

function devHash(input: string): string {
  // Development-only non-cryptographic checksum for local demo mode.
  // Replace with Amazon Cognito SRP/Hosted UI in production.
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `dev-${(h >>> 0).toString(16)}`;
}

const DEV_SESSION_KEY = "nivara_auth_session_v1";
const DEV_ACCOUNTS_KEY = "nivara_dev_accounts_v1";

/**
 * Placeholder admin invitation check for development mode only.
 * In production, Admin accounts must be provisioned directly in Amazon Cognito.
 */
const DEV_ADMIN_INVITE_CODE = "NIVARA-ADMIN-2026";

export const DEMO_ACCOUNTS: AuthUser[] = [
  {
    id: "usr-centre-1",
    name: "Priya Narayanan",
    organizationName: "Coimbatore Central Hub",
    email: "centre@nivara.org",
    role: "Collection Centre",
    subtitle: "Coimbatore Central Hub",
    phone: "+91 98422 33001",
    state: "Tamil Nadu",
    district: "Coimbatore",
    location: "11.0183, 76.9725",
    authMode: "dev-local",
  },
  {
    id: "usr-shelter-1",
    name: "Anitha Krishnan",
    organizationName: "Hope Shelter",
    email: "shelter@nivara.org",
    role: "Shelter",
    subtitle: "Hope Shelter",
    phone: "+91 98422 11204",
    state: "Tamil Nadu",
    district: "Coimbatore",
    capacity: 150,
    location: "10.9965, 76.9614",
    authMode: "dev-local",
  },
  {
    id: "usr-volunteer-1",
    name: "Arjun Menon",
    email: "volunteer@nivara.org",
    role: "Volunteer",
    subtitle: "Coimbatore · Van / Pickup",
    phone: "+91 98940 22110",
    vehicleType: "Van / Pickup",
    vehicleRegistration: "TN 38 CV 4412",
    location: "11.0168, 76.9558",
    authMode: "dev-local",
  },
  {
    id: "usr-donor-1",
    name: "Kaveri Foundation",
    organizationName: "Kaveri Foundation",
    email: "donor@nivara.org",
    role: "Donor",
    subtitle: "Community Donor",
    phone: "+91 94431 55008",
    address: "14 Avinashi Road, Coimbatore",
    authMode: "dev-local",
  },
  {
    id: "usr-admin-1",
    name: "Nivara Admin",
    email: "admin@nivara.org",
    role: "Admin",
    subtitle: "Platform Administrator",
    authMode: "dev-local",
  },
];

const DEFAULT_STORED_ACCOUNTS: StoredDevAccount[] = DEMO_ACCOUNTS.map(
  (acct) => ({
    ...acct,
    passwordHash: devHash("nivara123"),
  })
);

export const ROLE_ALLOWED_ROUTES: Record<UserRole, string[]> = {
  "Collection Centre": [
    "/",
    "/inventory",
    "/requests",
    "/volunteers",
    "/deliveries",
    "/reservations",
    "/map",
    "/settings",
  ],
  Shelter: [
    "/",
    "/centres",
    "/requests",
    "/shelter/reservations",
    "/deliveries",
    "/settings",
  ],
  Volunteer: [
    "/",
    "/requests",
    "/inventory",
    "/volunteer/jobs",
    "/deliveries",
    "/settings",
  ],
  Donor: ["/", "/centres", "/donor/needs", "/donor/donate", "/settings"],
  Admin: [
    "/",
    "/inventory",
    "/shelters",
    "/requests",
    "/volunteers",
    "/deliveries",
    "/rescuematch",
    "/reservations",
    "/analytics",
    "/map",
    "/settings",
  ],
};

export function canAccessRoute(role: UserRole, path: string): boolean {
  return ROLE_ALLOWED_ROUTES[role].includes(path);
}

function readStoredAccounts(): StoredDevAccount[] {
  try {
    const raw = localStorage.getItem(DEV_ACCOUNTS_KEY);
    if (!raw) return DEFAULT_STORED_ACCOUNTS;
    const parsed = JSON.parse(raw) as StoredDevAccount[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_STORED_ACCOUNTS;
  } catch {
    return DEFAULT_STORED_ACCOUNTS;
  }
}

function writeStoredAccounts(accounts: StoredDevAccount[]): void {
  try {
    localStorage.setItem(DEV_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function readSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(DEV_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

interface AuthResult {
  ok: boolean;
  error?: string;
  user?: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  isCognitoConfigured: boolean;
  signInAsDemo: (account: AuthUser) => void;
  loginWithCredentials: (email: string, password: string) => AuthResult;
  registerAccount: (payload: RegisterPayload) => AuthResult;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readSession());

  // Automatically switches when Amplify/Cognito env config is wired in Phase 7
  const isCognitoConfigured = Boolean(
    import.meta.env.VITE_COGNITO_USER_POOL_ID &&
      import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID
  );

  function persistSession(next: AuthUser | null) {
    setUser(next);
    try {
      if (next) {
        localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(DEV_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  function signInAsDemo(account: AuthUser) {
    persistSession({ ...account, authMode: "dev-local" });
  }

  function loginWithCredentials(email: string, password: string): AuthResult {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return { ok: false, error: "Please enter both email and password." };
    }

    const accounts = readStoredAccounts();
    const match = accounts.find(
      (a) => a.email.toLowerCase() === normalizedEmail
    );

    if (!match) {
      return {
        ok: false,
        error:
          "No account found with that email. Create an account or use Quick Dev Sign-In.",
      };
    }

    if (match.passwordHash !== devHash(password)) {
      return {
        ok: false,
        error: "Incorrect password. (Demo accounts use password: nivara123)",
      };
    }

    const sessionUser: AuthUser = {
      id: match.id,
      name: match.name,
      email: match.email,
      role: match.role,
      subtitle: match.subtitle,
      phone: match.phone,
      address: match.address,
      state: match.state,
      district: match.district,
      location: match.location,
      organizationName: match.organizationName,
      capacity: match.capacity,
      vehicleType: match.vehicleType,
      vehicleRegistration: match.vehicleRegistration,
      authMode: "dev-local",
    };

    persistSession(sessionUser);
    return { ok: true, user: sessionUser };
  }

  function registerAccount(payload: RegisterPayload): AuthResult {
    const normalizedEmail = payload.email.trim().toLowerCase();

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { ok: false, error: "Please enter a valid email address." };
    }

    if (payload.password.length < 6) {
      return {
        ok: false,
        error: "Password must be at least 6 characters long.",
      };
    }

    // Strict guard: block unrestricted public Admin registration
    if (payload.role === "Admin") {
      if (payload.adminInviteCode?.trim() !== DEV_ADMIN_INVITE_CODE) {
        return {
          ok: false,
          error:
            "Administrator registration is restricted. A valid administrator invitation code is required.",
        };
      }
    }

    const accounts = readStoredAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      return {
        ok: false,
        error: "An account with this email already exists. Please log in.",
      };
    }

    const subtitle =
      payload.role === "Collection Centre"
        ? payload.organizationName?.trim() || "Collection Centre"
        : payload.role === "Shelter"
        ? payload.organizationName?.trim() || "Shelter Partner"
        : payload.role === "Volunteer"
        ? `${payload.vehicleType || "Volunteer"}`
        : payload.role === "Donor"
        ? payload.organizationName?.trim() || "Community Donor"
        : "Platform Administrator";

    const newAccount: StoredDevAccount = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: payload.name.trim(),
      email: normalizedEmail,
      role: payload.role,
      subtitle,
      phone: payload.phone?.trim() || undefined,
      address: payload.address?.trim() || undefined,
      state: payload.state?.trim() || undefined,
      district: payload.district?.trim() || undefined,
      location: payload.location?.trim() || undefined,
      organizationName: payload.organizationName?.trim() || undefined,
      capacity: payload.capacity,
      vehicleType: payload.vehicleType || undefined,
      vehicleRegistration: payload.vehicleRegistration?.trim() || undefined,
      authMode: "dev-local",
      passwordHash: devHash(payload.password),
    };

    writeStoredAccounts([newAccount, ...accounts]);

    const { passwordHash: _, ...publicUser } = newAccount;
    void _;
    return { ok: true, user: publicUser };
  }

  function signOut() {
    persistSession(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isCognitoConfigured,
        signInAsDemo,
        loginWithCredentials,
        registerAccount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
