import type {
  EmergencyRequest,
  FutureReservation,
  InventoryItem,
  Shelter,
} from "../types/domain";

export interface WeatherScenarioInput {
  minTempC: number;
  coldWaveAlert: boolean;
  seasonalFactor: number; // e.g. 1.0 = normal, 1.25 = peak winter
}

export interface ShelterForecast {
  id: string;
  shelterId: string;
  shelterName: string;
  district: string;
  category: string;
  currentPendingDemand: number;
  futureHoldUnits: number;
  predictedDemand: number;
  availableNetworkStock: number;
  projectedShortage: number;
  shortageWindow: string;
  severity: "Critical Shortage" | "Watch" | "Covered";
  recommendedAction: string;
  formulaNote: string;
}

/**
 * Transparent baseline forecasting model (NOT trained ML, NOT live weather API).
 * Combines current shelter demand, scheduled 5-day future reservations,
 * seasonal winter factor, and simulated minimum temperature adjustment.
 */
export function computeFutureNeedsForecast(
  shelters: Shelter[],
  requests: EmergencyRequest[],
  inventory: InventoryItem[],
  futureReservations: FutureReservation[],
  weather: WeatherScenarioInput
): ShelterForecast[] {
  const weatherFactor = weather.coldWaveAlert
    ? 1.35
    : weather.minTempC <= 14
    ? 1.25
    : weather.minTempC <= 18
    ? 1.12
    : 1.0;

  const availableByCategory = new Map<string, number>();
  for (const item of inventory) {
    const avail = Math.max(
      0,
      item.quantity - (item.reservedQty ?? 0) - (item.pickedUpQty ?? 0)
    );
    availableByCategory.set(
      item.category,
      (availableByCategory.get(item.category) ?? 0) + avail
    );
  }

  const results: ShelterForecast[] = [];

  for (const shelter of shelters) {
    if (shelter.status === "Inactive") continue;

    const shelterReqs = requests.filter(
      (r) =>
        r.shelterId === shelter.id &&
        r.status !== "Cancelled" &&
        r.status !== "Fulfilled"
    );

    const shelterHolds = futureReservations.filter(
      (h) => h.shelterId === shelter.id && h.status !== "Cancelled"
    );

    const categories = new Set<string>([
      ...shelterReqs.map((r) => r.category),
      ...shelterHolds.map((h) => h.category),
    ]);

    for (const category of categories) {
      const currentPendingDemand = shelterReqs
        .filter((r) => r.category === category)
        .reduce((sum, r) => sum + Math.max(0, r.requiredQty - r.fulfilledQty), 0);

      const futureHoldUnits = shelterHolds
        .filter((h) => h.category === category)
        .reduce((sum, h) => sum + h.quantity, 0);

      const baseline = currentPendingDemand + futureHoldUnits;
      if (baseline <= 0) continue;

      const predictedDemand = Math.ceil(
        baseline * weather.seasonalFactor * weatherFactor
      );
      const availableNetworkStock = availableByCategory.get(category) ?? 0;
      const projectedShortage = Math.max(
        0,
        predictedDemand - availableNetworkStock
      );

      const severity: ShelterForecast["severity"] =
        projectedShortage >= 25
          ? "Critical Shortage"
          : projectedShortage > 0
          ? "Watch"
          : "Covered";

      const shortageWindow =
        severity === "Critical Shortage"
          ? "Next 24–72 hours"
          : severity === "Watch"
          ? "Next 3–5 days"
          : "No shortage projected";

      const recommendedAction =
        projectedShortage > 0
          ? `Replenish +${projectedShortage} ${category.toLowerCase()} unit(s) at ${shelter.city} collection hub or redistribute from surplus hubs.`
          : `Current stock (${availableNetworkStock}) covers projected ${category.toLowerCase()} demand.`;

      results.push({
        id: `${shelter.id}-${category}`,
        shelterId: shelter.id,
        shelterName: shelter.name,
        district: shelter.city,
        category,
        currentPendingDemand,
        futureHoldUnits,
        predictedDemand,
        availableNetworkStock,
        projectedShortage,
        shortageWindow,
        severity,
        recommendedAction,
        formulaNote: `ceil((${currentPendingDemand} pending + ${futureHoldUnits} future) × ${weather.seasonalFactor.toFixed(
          2
        )} seasonal × ${weatherFactor.toFixed(2)} weather)`,
      });
    }
  }

  return results.sort((a, b) => b.projectedShortage - a.projectedShortage);
}
