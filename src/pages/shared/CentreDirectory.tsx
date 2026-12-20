import { MapPin, Package, Phone, Warehouse } from "lucide-react";
import LiveOperationsMap from "../../components/LiveOperationsMap";
import { haversineKm, resolveCentreCoords, resolveCityCoords } from "../../services/geo";
import { storage } from "../../services/storage";
import { useAuth } from "../../context/AuthContext";

export default function CentreDirectory() {
  const { user } = useAuth();
  const inventory = storage.getInventory();
  const userOrigin = resolveCityCoords(user?.district || user?.location || "Coimbatore");

  const centres = Array.from(
    inventory.reduce((map, item) => {
      const existing = map.get(item.centre) ?? {
        name: item.centre,
        totalQty: 0,
        availableQty: 0,
        categories: new Map<string, number>(),
      };
      const avail = Math.max(0, item.quantity - (item.reservedQty ?? 0));
      existing.totalQty += item.quantity;
      existing.availableQty += avail;
      existing.categories.set(
        item.category,
        (existing.categories.get(item.category) ?? 0) + avail
      );
      map.set(item.centre, existing);
      return map;
    }, new Map<string, { name: string; totalQty: number; availableQty: number; categories: Map<string, number> }>())
  )
    .map(([, c]) => {
      const coords = resolveCentreCoords(c.name);
      return {
        ...c,
        distanceKm: haversineKm(userOrigin, coords),
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return (
    <div className="space-y-6">
      <div>
        <span className="breadcrumb">Pages / Collection Centre Directory</span>
        <h1 className="text-2xl font-bold text-[#1e3029] mt-1">
          Collection Centre Directory
        </h1>
        <p className="text-xs text-[#7c8c83] mt-1">
          Explore {centres.length} registered hubs sorted by distance, showing
          available item categories and stock. (Demo data)
        </p>
      </div>

      <LiveOperationsMap
        height="320px"
        title="Collection Centres & Network Map"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {centres.map((centre) => (
          <div
            key={centre.name}
            className="bg-white rounded-2xl border border-[#e3eae4] p-5 shadow-sm space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#e4f3e8] text-[#1e6848] flex items-center justify-center">
                  <Warehouse size={19} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1e3029]">
                    {centre.name}
                  </h3>
                  <span className="text-[11px] text-[#6a7d72] inline-flex items-center gap-1">
                    <MapPin size={11} /> ~{centre.distanceKm.toFixed(1)} km away
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e4f3e8] text-[#2c6b42]">
                {centre.availableQty} avail
              </span>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#f1f4f2]">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#7c8c83]">
                Available Categories
              </span>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(centre.categories.entries()).map(([cat, qty]) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1 text-[11px] bg-[#f6f8f7] border border-[#e3eae4] px-2.5 py-1 rounded-full text-[#1e3029]"
                  >
                    <Package size={11} className="text-[#1e6848]" />
                    {cat}: <strong>{qty}</strong>
                  </span>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-[#6a7d72] inline-flex items-center gap-1 pt-1">
              <Phone size={11} /> Contact hub desk: +91 98422 33001 (Demo)
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
