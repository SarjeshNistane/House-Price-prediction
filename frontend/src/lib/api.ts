/** Typed FastAPI client for EstateIQ. Never falls back to /api in production builds. */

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
import { resolveApiConfig, UNCONFIGURED_API_MESSAGE } from "./apiConfig";

export const API_CONFIG = resolveApiConfig({
  isDev: import.meta.env.DEV,
  rawBaseUrl: import.meta.env.VITE_API_BASE_URL as string | undefined,
});

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_CONFIG.isConfigured || !API_CONFIG.baseUrl) {
    throw new ApiError(0, API_CONFIG.errorMessage ?? UNCONFIGURED_API_MESSAGE);
  }

  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_CONFIG.baseUrl}${cleanPath}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as {
        message?: string;
        detail?: string | Array<{ msg?: string }>;
      };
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
