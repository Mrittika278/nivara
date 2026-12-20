import { Cloud, LogOut, ShieldCheck, UserCog } from "lucide-react";
import {
  ALL_ROLES,
  DEMO_ACCOUNTS,
  ROLE_ALLOWED_ROUTES,
  useAuth,
} from "../context/AuthContext";

export default function Settings() {
  const { user, signInAsDemo, signOut } = useAuth();
  const roles = ALL_ROLES;

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Settings</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Authentication &amp; Role-Based Access
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Manage active role session, inspect permission boundaries, and view
          AWS Amplify Gen 2 backend readiness.
        </p>
      </div>

      {/* Active Account */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#123c30] text-white font-bold flex items-center justify-center">
            {user?.name.charAt(0) ?? "A"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <strong className="text-sm text-[#1e3029]">{user?.name}</strong>
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e4f3e8] text-[#2c6b42]">
                {user?.role}
              </span>
            </div>
            <p className="text-xs text-[#6a7d72]">
              {user?.email} · {user?.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#dfe7e1] text-xs font-medium text-[#c45b52] hover:bg-red-50 cursor-pointer"
        >
          <LogOut size={14} /> Sign out
        </button>
      </div>

      {/* Quick Role Switcher */}
      <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <UserCog size={18} className="text-[#1e6848]" />
          <h3 className="text-base font-bold text-[#1e3029]">
            Switch Role Preview
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {DEMO_ACCOUNTS.map((acct) => {
            const isCurrent = user?.role === acct.role;
            return (
              <button
                key={acct.id}
                type="button"
                onClick={() => signInAsDemo(acct)}
                className={`text-left rounded-xl border p-4 cursor-pointer transition-all ${
                  isCurrent
                    ? "border-[#1e6848] bg-[#f4faf6]"
                    : "border-[#e3eae4] hover:border-[#bfd2c6]"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-sm text-[#1e3029]">
                    {acct.role}
                  </strong>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold text-[#1e6848]">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6a7d72]">{acct.name}</p>
                <p className="text-[11px] text-[#8ca095] mt-1">{acct.email}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Permission Matrix & AWS Backend Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#1e6848]" />
            <h3 className="text-base font-bold text-[#1e3029]">
              Role Permission Matrix
            </h3>
          </div>
          <div className="space-y-2.5">
            {roles.map((r) => (
              <div
                key={r}
                className="bg-[#f8faf8] border border-[#edf0ed] rounded-xl p-3 text-xs"
              >
                <strong className="text-[#1e3029] block mb-1">{r}</strong>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_ALLOWED_ROUTES[r].map((route) => (
                    <code
                      key={route}
                      className="text-[10px] bg-white border border-[#dfe7e1] px-2 py-0.5 rounded"
                    >
                      {route === "/" ? "/dashboard" : route}
                    </code>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Cloud size={18} className="text-[#1e6848]" />
            <h3 className="text-base font-bold text-[#1e3029]">
              AWS Amplify Gen 2 Stack
            </h3>
          </div>
          <p className="text-xs text-[#6a7d72] leading-relaxed">
            Backend infrastructure is scaffolded in <code>amplify/</code> for
            Amazon Cognito, DynamoDB, AWS Lambda, and Amplify Hosting:
          </p>
          <ul className="text-xs text-[#294536] space-y-1.5 list-disc pl-5">
            <li>
              <code>amplify/auth/resource.ts</code> — Cognito User Pool with{" "}
              <code>Admin</code>, <code>Shelter</code>, and{" "}
              <code>Volunteer</code> groups.
            </li>
            <li>
              <code>amplify/data/resource.ts</code> — DynamoDB-backed Amplify
              Data models &amp; group authorization.
            </li>
            <li>
              <code>amplify/functions/reserve-inventory/</code> — Atomic
              DynamoDB <code>TransactWriteItems</code> reservation Lambda.
            </li>
            <li>
              <code>amplify/functions/confirm-delivery/</code> — OTP/QR
              verification &amp; fulfilment Lambda.
            </li>
            <li>
              <code>amplify.yml</code> — AWS Amplify Hosting build spec.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
