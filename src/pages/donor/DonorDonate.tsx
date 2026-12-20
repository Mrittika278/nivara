import { useEffect, useState } from "react";
import { CheckCircle2, HeartHandshake, Receipt, ShieldAlert } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { storage } from "../../services/storage";
import type { DonorDonation } from "../../types/domain";

export default function DonorDonate() {
  const { user } = useAuth();
  const [donations, setDonations] = useState<DonorDonation[]>(() =>
    storage.getDonations()
  );
  const centres = Array.from(
    new Set(storage.getInventory().map((i) => i.centre))
  );

  const [centreName, setCentreName] = useState(centres[0] ?? "Coimbatore Central");
  const [amount, setAmount] = useState("2500");
  const [purpose, setPurpose] = useState("Winter blankets & essential supplies");
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<DonorDonation | null>(null);

  useEffect(() => {
    storage.saveDonations(donations);
  }, [donations]);

  const myDonations = donations.filter(
    (d) =>
      user?.role === "Admin" ||
      d.donorEmail.toLowerCase() === (user?.email ?? "").toLowerCase()
  );
  const totalDonated = myDonations.reduce((sum, d) => sum + d.amount, 0);

  function handleDonate(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setError("Minimum sandbox donation amount is ₹100.");
      return;
    }
    setError(null);

    const receiptId = `NVR-SBX-${new Date().getFullYear()}-${String(
      donations.length + 1
    ).padStart(3, "0")}`;

    const entry: DonorDonation = {
      id: `don-${crypto.randomUUID().slice(0, 8)}`,
      donorName: user?.name ?? "Donor",
      donorEmail: user?.email ?? "donor@nivara.org",
      centreName,
      amount: numericAmount,
      currency: "INR",
      purpose: purpose.trim() || "General relief essentials",
      receiptId,
      sandbox: true,
      createdAt: new Date().toISOString(),
    };

    setDonations((prev) => [entry, ...prev]);
    setConfirmation(entry);
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Donate &amp; History</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Donation Management
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Support collection centres directly to procure blankets, jackets,
          food, and essential medicines.
        </p>
      </div>

      {/* Clear Sandbox Disclaimer */}
      <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
        <ShieldAlert size={16} className="shrink-0 mt-0.5 text-amber-700" />
        <div>
          <strong>Payment Sandbox / Demo Flow:</strong> No payment gateway is
          connected yet. Submitting this form records a clearly labelled{" "}
          <strong>sandbox receipt</strong> locally—no real money is charged or
          transferred.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Donation Form */}
        <form
          onSubmit={handleDonate}
          className="lg:col-span-2 bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <HeartHandshake size={18} className="text-[#1e6848]" />
            <h3 className="text-base font-bold text-[#1e3029]">
              Make a Sandbox Donation
            </h3>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {confirmation && (
            <div className="text-xs text-[#1e6848] bg-[#e4f3e8] border border-[#b9dfc4] rounded-lg px-3 py-2.5 space-y-1">
              <div className="font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} /> Sandbox receipt recorded
              </div>
              <div>
                Receipt <code>{confirmation.receiptId}</code> · ₹
                {confirmation.amount.toLocaleString("en-IN")} to{" "}
                <strong>{confirmation.centreName}</strong>
              </div>
            </div>
          )}

          <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
            Intended Collection Centre
            <select
              value={centreName}
              onChange={(e) => setCentreName(e.target.value)}
              className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white"
            >
              {centres.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
            Amount (INR ₹)
            <input
              type="number"
              min={100}
              step={100}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal"
            />
          </label>

          <div className="flex gap-2 flex-wrap">
            {[1000, 2500, 5000, 10000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="px-2.5 py-1 rounded-full text-xs border border-[#dfe7e1] bg-[#f8faf8] hover:bg-[#e8f3ec] cursor-pointer"
              >
                ₹{preset.toLocaleString("en-IN")}
              </button>
            ))}
          </div>

          <label className="grid gap-1.5 text-xs font-semibold text-[#294536]">
            Purpose / Note
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Blankets for Coimbatore hub"
              className="px-3 py-2.5 border border-[#dfe7e1] rounded-lg text-sm font-normal"
            />
          </label>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-sm font-semibold cursor-pointer"
          >
            Record Sandbox Donation (₹{Number(amount || 0).toLocaleString("en-IN")})
          </button>
        </form>

        {/* Donation History & Receipts */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#1e3029]">
                Donation History &amp; Sandbox Receipts
              </h3>
              <p className="text-xs text-[#7c8c83]">
                {myDonations.length} record(s) · Total ₹
                {totalDonated.toLocaleString("en-IN")} (Demo Sandbox)
              </p>
            </div>
            <Receipt size={18} className="text-[#1e6848]" />
          </div>

          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>RECEIPT</th>
                  <th>CENTRE</th>
                  <th>PURPOSE</th>
                  <th>AMOUNT</th>
                  <th>DATE</th>
                </tr>
              </thead>
              <tbody>
                {myDonations.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <code className="text-[11px] font-semibold">
                        {d.receiptId}
                      </code>
                      <span className="block text-[10px] text-amber-700">
                        SANDBOX
                      </span>
                    </td>
                    <td><strong>{d.centreName}</strong></td>
                    <td>{d.purpose}</td>
                    <td>
                      <strong>₹{d.amount.toLocaleString("en-IN")}</strong>
                    </td>
                    <td>{new Date(d.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
                {myDonations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-[#7c8c83] py-8">
                      No donations recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
