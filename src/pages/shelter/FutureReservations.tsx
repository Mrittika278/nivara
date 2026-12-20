import { useEffect, useState } from "react";
import { CalendarClock, Info, Plus, XCircle } from "lucide-react";
import { storage } from "../../services/storage";
import type { FutureReservation, ItemCategory } from "../../types/domain";

const DEFAULT_NEEDED_DATE = () => {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().split("T")[0];
};

export default function FutureReservations() {
  const [items, setItems] = useState<FutureReservation[]>(() =>
    storage.getFutureReservations()
  );
  const shelters = storage.getShelters();
  const centres = Array.from(
    new Set(storage.getInventory().map((i) => i.centre))
  );

  const [shelterId, setShelterId] = useState(shelters[0]?.id ?? "sh-1");
  const [centreName, setCentreName] = useState(centres[0] ?? "Coimbatore Central");
  const [category, setCategory] = useState<ItemCategory>("Food");
  const [itemName, setItemName] = useState("Dry Ration Kits");
  const [quantity, setQuantity] = useState("15");
  const [neededDate, setNeededDate] = useState(DEFAULT_NEEDED_DATE);

  useEffect(() => {
    storage.saveFutureReservations(items);
  }, [items]);

  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(quantity);
    if (!itemName.trim() || !Number.isFinite(qty) || qty <= 0) return;

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();

    const next: FutureReservation = {
      id: `fres-${crypto.randomUUID().slice(0, 8)}`,
      shelterId,
      centreName,
      category,
      itemName: itemName.trim(),
      quantity: qty,
      neededDate,
      status: "Unconfirmed Hold",
      expiresAt,
      createdAt: now.toISOString(),
    };
    setItems((prev) => [next, ...prev]);
  }

  function handleCancel(id: string) {
    setItems((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "Cancelled" } : r))
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Future Reservations</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Future Resource Reservations (Next 5 Days)
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Pre-schedule food, medicines, blankets, and essentials for upcoming
          shelter needs.
        </p>
      </div>

      <div className="flex items-start gap-2.5 bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-xs text-sky-900">
        <Info size={16} className="shrink-0 mt-0.5 text-sky-700" />
        <span>
          <strong>Important:</strong> Unconfirmed future holds are{" "}
          <strong>not counted as guaranteed stock</strong> until approved and
          atomically committed by the collection centre.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-2 bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3.5 h-fit"
        >
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-[#1e6848]" />
            <h3 className="text-base font-bold text-[#1e3029]">
              Schedule Reservation
            </h3>
          </div>

          <label className="grid gap-1 text-xs font-semibold text-[#294536]">
            Shelter
            <select
              value={shelterId}
              onChange={(e) => setShelterId(e.target.value)}
              className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white"
            >
              {shelters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-semibold text-[#294536]">
            Collection Centre
            <select
              value={centreName}
              onChange={(e) => setCentreName(e.target.value)}
              className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white"
            >
              {centres.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-xs font-semibold text-[#294536]">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal bg-white"
              >
                <option value="Food">Food</option>
                <option value="Medicine">Medicine</option>
                <option value="Blanket">Blanket</option>
                <option value="Jacket">Jacket</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-[#294536]">
              Quantity
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal"
              />
            </label>
          </div>

          <label className="grid gap-1 text-xs font-semibold text-[#294536]">
            Item Name
            <input
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal"
            />
          </label>

          <label className="grid gap-1 text-xs font-semibold text-[#294536]">
            Needed Date
            <input
              type="date"
              value={neededDate}
              onChange={(e) => setNeededDate(e.target.value)}
              className="px-3 py-2 border border-[#dfe7e1] rounded-lg text-sm font-normal"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#1e6848] hover:bg-[#175339] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus size={15} /> Create Hold Request
          </button>
        </form>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-[#1e3029]">
            Scheduled Future Holds ({items.length})
          </h3>

          <div className="space-y-2.5">
            {items.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#e3eae4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-sm text-[#1e3029]">
                      {r.quantity} × {r.itemName}
                    </strong>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        r.status === "Confirmed"
                          ? "bg-[#e4f3e8] text-[#2c6b42]"
                          : r.status === "Cancelled"
                          ? "bg-gray-100 text-gray-500"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-[#566d60]">
                    {shelterMap.get(r.shelterId)?.name ?? "Shelter"} · From{" "}
                    <strong>{r.centreName}</strong> · Needed {r.neededDate}
                  </p>
                  <p className="text-[11px] text-[#8ca095]">
                    Hold expires: {new Date(r.expiresAt).toLocaleString()}
                  </p>
                </div>

                {r.status === "Unconfirmed Hold" && (
                  <button
                    type="button"
                    onClick={() => handleCancel(r.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#c45b52] hover:underline cursor-pointer shrink-0"
                  >
                    <XCircle size={14} /> Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
