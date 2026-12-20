import type {
  EmergencyRequest,
  InventoryItem,
  Shelter,
  UrgencyLevel,
  Volunteer,
} from "../types/domain";
import {
  haversineKm,
  resolveCentreCoords,
  resolveShelterCoords,
} from "./geo";

export interface MatchScoreBreakdown {
  urgency: number;
  deadline: number;
  demand: number;
  feasibility: number;
  total: number;
}

export interface RescueMatchRecommendation {
  id: string;
  request: EmergencyRequest;
  shelter: Shelter;
  inventoryItem: InventoryItem;
  availableStock: number;
  unmetDemand: number;
  recommendedQty: number;
  suggestedVolunteer: Volunteer | null;
  score: MatchScoreBreakdown;
  rationale: string[];
}

const URGENCY_POINTS: Record<UrgencyLevel, number> = {
  Critical: 35,
  High: 25,
  Medium: 15,
  Low: 5,
};

function getDeadlinePoints(deadline: string): { points: number; label: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(deadline);
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays <= 1) {
    return {
      points: 25,
      label: diffDays < 0 ? "Overdue deadline" : "Due within 24 hours",
    };
  }
  if (diffDays <= 3) {
    return { points: 20, label: `Due in ${diffDays} days` };
  }
  if (diffDays <= 7) {
    return { points: 12, label: `Due in ${diffDays} days` };
  }
  return { points: 5, label: `Due in ${diffDays} days` };
}

export function generateRescueMatches(
  inventory: InventoryItem[],
  requests: EmergencyRequest[],
  shelters: Shelter[],
  volunteers: Volunteer[]
): RescueMatchRecommendation[] {
  const shelterMap = new Map(shelters.map((s) => [s.id, s]));

  const activeRequests = requests.filter(
    (r) =>
      r.status !== "Cancelled" &&
      r.status !== "Fulfilled" &&
      r.requiredQty > r.fulfilledQty
  );

  const candidates: Array<{
    request: EmergencyRequest;
    shelter: Shelter;
    inventoryItem: InventoryItem;
    availableStock: number;
    unmetDemand: number;
    suggestedVolunteer: Volunteer | null;
    score: MatchScoreBreakdown;
    rationale: string[];
  }> = [];

  for (const req of activeRequests) {
    const shelter = shelterMap.get(req.shelterId);
    if (!shelter || shelter.status === "Inactive") continue;

    const unmetDemand = req.requiredQty - req.fulfilledQty;
    const urgencyPts = URGENCY_POINTS[req.urgency];
    const deadlineInfo = getDeadlinePoints(req.deadline);
    const demandPts = Math.round((unmetDemand / req.requiredQty) * 15);

    for (const item of inventory) {
      const availableStock = Math.max(
        0,
        item.quantity - (item.reservedQty ?? 0) - (item.pickedUpQty ?? 0)
      );
      if (availableStock <= 0) continue;
      if (item.category.toLowerCase() !== req.category.toLowerCase()) continue;

      const distanceKm = haversineKm(
        resolveCentreCoords(item.centre),
        resolveShelterCoords(shelter)
      );
      const sameCity = item.centre
        .toLowerCase()
        .includes(shelter.city.toLowerCase());
      const exactNameMatch =
        item.name.toLowerCase() === req.itemName.toLowerCase();

      const localVolunteer =
        volunteers.find(
          (v) =>
            v.availability === "Available" &&
            v.city.toLowerCase() === shelter.city.toLowerCase()
        ) ??
        volunteers.find((v) => v.availability === "Available") ??
        null;

      // Distance-weighted feasibility score (closer = higher score)
      let feasibilityPts =
        distanceKm <= 10 ? 15 : distanceKm <= 35 ? 11 : distanceKm <= 75 ? 7 : 3;
      feasibilityPts += exactNameMatch ? 5 : 2;
      if (localVolunteer) {
        feasibilityPts +=
          localVolunteer.city.toLowerCase() === shelter.city.toLowerCase()
            ? 5
            : 2;
      }

      const total = urgencyPts + deadlineInfo.points + demandPts + feasibilityPts;

      const rationale: string[] = [
        `${req.urgency} urgency (+${urgencyPts})`,
        `${deadlineInfo.label} (+${deadlineInfo.points})`,
        `${sameCity ? "Same-city" : "Regional"} dispatch from ${item.centre} (~${distanceKm.toFixed(1)} km)`,
      ];

      if (exactNameMatch) {
        rationale.push(`Exact item match (${item.name})`);
      }
      if (localVolunteer) {
        rationale.push(
          `Available volunteer nearby: ${localVolunteer.name} (${localVolunteer.vehicleType})`
        );
      }

      candidates.push({
        request: req,
        shelter,
        inventoryItem: item,
        availableStock,
        unmetDemand,
        suggestedVolunteer: localVolunteer,
        score: {
          urgency: urgencyPts,
          deadline: deadlineInfo.points,
          demand: demandPts,
          feasibility: feasibilityPts,
          total,
        },
        rationale,
      });
    }
  }

  candidates.sort((a, b) => b.score.total - a.score.total);

  // Greedy allocation cap pass so we never recommend more than remaining stock or unmet demand
  const remainingStock = new Map<number, number>();
  const remainingDemand = new Map<string, number>();

  for (const item of inventory) {
    remainingStock.set(
      item.id,
      Math.max(0, item.quantity - (item.reservedQty ?? 0))
    );
  }
  for (const req of activeRequests) {
    remainingDemand.set(req.id, Math.max(0, req.requiredQty - req.fulfilledQty));
  }

  const recommendations: RescueMatchRecommendation[] = [];

  for (const c of candidates) {
    const stockLeft = remainingStock.get(c.inventoryItem.id) ?? 0;
    const demandLeft = remainingDemand.get(c.request.id) ?? 0;
    if (stockLeft <= 0 || demandLeft <= 0) continue;

    const recommendedQty = Math.min(stockLeft, demandLeft);
    remainingStock.set(c.inventoryItem.id, stockLeft - recommendedQty);
    remainingDemand.set(c.request.id, demandLeft - recommendedQty);

    recommendations.push({
      id: `${c.request.id}__${c.inventoryItem.id}`,
      request: c.request,
      shelter: c.shelter,
      inventoryItem: c.inventoryItem,
      availableStock: c.availableStock,
      unmetDemand: c.unmetDemand,
      recommendedQty,
      suggestedVolunteer: c.suggestedVolunteer,
      score: c.score,
      rationale: c.rationale,
    });
  }

  return recommendations;
}
