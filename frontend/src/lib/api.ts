/** Typed FastAPI client for EstateIQ. Uses VITE_API_BASE_URL or Vite /api dev proxy. */

import type {
  BatchPredictionResponse,
  ExplanationResponse,
  HealthResponse,
  IntervalLevel,
  MarketSummaryResponse,
  MetadataResponse,
  PerformanceResponse,
  PredictionResponse,
  PropertyInput,
} from "../types/api";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "/api";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string; detail?: string | Array<{ msg?: string }> };
      if (typeof body.message === "string") msg = body.message;
      else if (typeof body.detail === "string") msg = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) msg = body.detail[0].msg;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(res.status, msg);
  }
  return (await res.json()) as T;
}

export const estateApi = {
  health: () => requestJson<HealthResponse>("/health"),
  metadata: () => requestJson<MetadataResponse>("/metadata"),
  marketSummary: () => requestJson<MarketSummaryResponse>("/market/summary"),
  performance: () => requestJson<PerformanceResponse>("/models/performance"),
  predict: (property: PropertyInput, intervalLevel: IntervalLevel) =>
    requestJson<PredictionResponse>("/predict", {
      method: "POST",
      body: JSON.stringify({ property, interval_level: intervalLevel }),
    }),
  explain: (property: PropertyInput) =>
    requestJson<ExplanationResponse>("/explain", {
      method: "POST",
      body: JSON.stringify(property),
    }),
  predictBatch: (properties: Record<string, unknown>[], intervalLevel: IntervalLevel) =>
    requestJson<BatchPredictionResponse>("/predict/batch", {
      method: "POST",
      body: JSON.stringify({ properties, interval_level: intervalLevel }),
    }),
};
