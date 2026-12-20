import type {
  DeliveryAssignment,
  DonorDonation,
  EmergencyRequest,
  InventoryItem,
} from "../types/domain";
import { storage } from "./storage";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)
  ?.trim()
  .replace(/\/$/, "");

export const isAwsApiConfigured = Boolean(API_BASE_URL);

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  source: "aws-api" | "demo-fallback";
}

function getAuthToken(): string | null {
  try {
    return localStorage.getItem("nivara_cognito_id_token");
  } catch {
    return null;
  }
}

async function httpRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  if (!API_BASE_URL) {
    return {
      ok: false,
      error: "AWS API Gateway URL not configured.",
      source: "demo-fallback",
    };
  }

  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error ?? `API error (${res.status})`,
        source: "aws-api",
      };
    }
    return { ok: true, data: json.data, source: "aws-api" };
  } catch {
    return {
      ok: false,
      error: "Unable to reach AWS API Gateway endpoint.",
      source: "aws-api",
    };
  }
}

export const nivaraApi = {
  async listInventory(): Promise<ApiResult<InventoryItem[]>> {
    if (!isAwsApiConfigured) {
      return {
        ok: true,
        data: storage.getInventory(),
        source: "demo-fallback",
      };
    }
    return httpRequest<InventoryItem[]>("/inventory");
  },

  async createInventory(
    input: Omit<InventoryItem, "id">
  ): Promise<ApiResult<InventoryItem>> {
    if (!isAwsApiConfigured) {
      const next: InventoryItem = { ...input, id: Date.now() };
      storage.saveInventory([next, ...storage.getInventory()]);
      return { ok: true, data: next, source: "demo-fallback" };
    }
    return httpRequest<InventoryItem>("/inventory", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async updateInventory(
    id: number | string,
    patch: Partial<Pick<InventoryItem, "quantity" | "condition">>
  ): Promise<ApiResult<InventoryItem>> {
    if (!isAwsApiConfigured) {
      const updated = storage
        .getInventory()
        .map((i) => (String(i.id) === String(id) ? { ...i, ...patch } : i));
      storage.saveInventory(updated);
      const match = updated.find((i) => String(i.id) === String(id));
      return match
        ? { ok: true, data: match, source: "demo-fallback" }
        : { ok: false, error: "Inventory item not found.", source: "demo-fallback" };
    }
    return httpRequest<InventoryItem>(`/inventory/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  async deleteInventory(id: number | string): Promise<ApiResult<{ deleted: boolean }>> {
    if (!isAwsApiConfigured) {
      storage.saveInventory(
        storage.getInventory().filter((i) => String(i.id) !== String(id))
      );
      return { ok: true, data: { deleted: true }, source: "demo-fallback" };
    }
    return httpRequest<{ deleted: boolean }>(`/inventory/${id}`, {
      method: "DELETE",
    });
  },

  async listRequests(): Promise<ApiResult<EmergencyRequest[]>> {
    if (!isAwsApiConfigured) {
      return {
        ok: true,
        data: storage.getRequests(),
        source: "demo-fallback",
      };
    }
    return httpRequest<EmergencyRequest[]>("/requests");
  },

  async createRequest(
    input: Omit<EmergencyRequest, "id" | "createdAt" | "updatedAt" | "fulfilledQty" | "status">
  ): Promise<ApiResult<EmergencyRequest>> {
    if (!isAwsApiConfigured) {
      const now = new Date().toISOString();
      const next: EmergencyRequest = {
        ...input,
        id: `req-${crypto.randomUUID().slice(0, 8)}`,
        fulfilledQty: 0,
        status: "Pending",
        createdAt: now,
        updatedAt: now,
      };
      storage.saveRequests([next, ...storage.getRequests()]);
      return { ok: true, data: next, source: "demo-fallback" };
    }
    return httpRequest<EmergencyRequest>("/requests", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async updateRequest(
    id: string,
    patch: Partial<Pick<EmergencyRequest, "status" | "urgency" | "deadline">>
  ): Promise<ApiResult<EmergencyRequest>> {
    if (!isAwsApiConfigured) {
      const now = new Date().toISOString();
      const updated = storage
        .getRequests()
        .map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now } : r));
      storage.saveRequests(updated);
      const match = updated.find((r) => r.id === id);
      return match
        ? { ok: true, data: match, source: "demo-fallback" }
        : { ok: false, error: "Request not found.", source: "demo-fallback" };
    }
    return httpRequest<EmergencyRequest>(`/requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  async listJobs(): Promise<ApiResult<DeliveryAssignment[]>> {
    if (!isAwsApiConfigured) {
      return {
        ok: true,
        data: storage.getAssignments(),
        source: "demo-fallback",
      };
    }
    return httpRequest<DeliveryAssignment[]>("/jobs");
  },

  async acceptJob(
    jobId: string,
    volunteerId: string
  ): Promise<ApiResult<DeliveryAssignment>> {
    if (!isAwsApiConfigured) {
      const latest = storage.getAssignments();
      const target = latest.find((a) => a.id === jobId);
      if (!target || target.volunteerId) {
        return {
          ok: false,
          error:
            "Conflict: this delivery job was already accepted by another volunteer.",
          source: "demo-fallback",
        };
      }
      const updated = latest.map((a) =>
        a.id === jobId ? { ...a, volunteerId } : a
      );
      storage.saveAssignments(updated);
      return {
        ok: true,
        data: updated.find((a) => a.id === jobId),
        source: "demo-fallback",
      };
    }
    return httpRequest<DeliveryAssignment>(`/jobs/${jobId}/accept`, {
      method: "POST",
    });
  },

  async listDonations(): Promise<ApiResult<DonorDonation[]>> {
    if (!isAwsApiConfigured) {
      return {
        ok: true,
        data: storage.getDonations(),
        source: "demo-fallback",
      };
    }
    return httpRequest<DonorDonation[]>("/donations");
  },
};
