/** Resilient typed FastAPI client with AbortController timeouts & structured error bodies. */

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
import { ApiError, extractSafeErrorMessage } from "./apiError";

export { ApiError } from "./apiError";

export const API_CONFIG = resolveApiConfig({
  isDev: import.meta.env.DEV,
  rawBaseUrl: import.meta.env.VITE_API_BASE_URL as string | undefined,
});

const DEFAULT_TIMEOUT_MS = 15_000;
const HEAVY_TIMEOUT_MS = 25_000;

async function fetchWithTimeout(
  path: string,
  init: RequestInit | undefined,
  timeoutMs: number
): Promise<{ res: Response; body: unknown; endpoint: string }> {
  if (!API_CONFIG.isConfigured || !API_CONFIG.baseUrl) {
    throw new ApiError({
      status: 0,
      endpoint: path,
      category: "NOT_CONFIGURED",
      message: API_CONFIG.errorMessage ?? UNCONFIGURED_API_MESSAGE,
    });
  }

  const endpoint = path.startsWith("/") ? path : `/${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    throw new ApiError({
      status: 0,
      endpoint,
      category: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      message: isAbort
        ? `Request to ${endpoint} timed out after ${Math.round(timeoutMs / 1000)}s.`
        : "Unable to reach the EstateIQ backend service.",
    });
  } finally {
    clearTimeout(timer);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  return { res, body, endpoint };
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const { res, body, endpoint } = await fetchWithTimeout(path, init, timeoutMs);
  if (!res.ok) {
    throw new ApiError({
      status: res.status,
      endpoint,
      message: extractSafeErrorMessage(body, res.status),
      body,
    });
  }
  return body as T;
}

export const estateApi = {
  /** Preserves structured HealthResponse JSON even on HTTP 503 (model not ready). */
  health: async (): Promise<HealthResponse> => {
    const { res, body, endpoint } = await fetchWithTimeout("/health", undefined, DEFAULT_TIMEOUT_MS);
    if (
      (res.ok || res.status === 503) &&
      body &&
      typeof body === "object" &&
      "model_ready" in (body as Record<string, unknown>)
    ) {
      return body as HealthResponse;
    }
    throw new ApiError({
      status: res.status,
      endpoint,
      message: extractSafeErrorMessage(body, res.status),
      body,
    });
  },
  metadata: () => requestJson<MetadataResponse>("/metadata"),
  marketSummary: () => requestJson<MarketSummaryResponse>("/market/summary"),
  performance: () => requestJson<PerformanceResponse>("/models/performance"),
  predict: (property: PropertyInput, intervalLevel: IntervalLevel) =>
    requestJson<PredictionResponse>(
      "/predict",
      {
        method: "POST",
        body: JSON.stringify({ property, interval_level: intervalLevel }),
      },
      HEAVY_TIMEOUT_MS
    ),
  explain: (property: PropertyInput) =>
    requestJson<ExplanationResponse>(
      "/explain",
      {
        method: "POST",
        body: JSON.stringify(property),
      },
      HEAVY_TIMEOUT_MS
    ),
  predictBatch: (properties: Record<string, unknown>[], intervalLevel: IntervalLevel) =>
    requestJson<BatchPredictionResponse>(
      "/predict/batch",
      {
        method: "POST",
        body: JSON.stringify({ properties, interval_level: intervalLevel }),
      },
      HEAVY_TIMEOUT_MS
    ),
};
