/** Resilient typed FastAPI client with centralized endpoint timeouts & AbortSignal support. */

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

/** Centralized endpoint timeout defaults (ms) accounting for cold starts & batch processing. */
export const API_TIMEOUTS = {
  health: 75_000,
  healthLive: 15_000,
  healthReady: 75_000,
  metadata: 20_000,
  marketSummary: 20_000,
  performance: 20_000,
  predict: 45_000,
  explain: 45_000,
  predictBatch: 90_000,
} as const;

export interface RequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function fetchWithTimeout(
  path: string,
  init: RequestInit | undefined,
  defaultTimeoutMs: number,
  options?: RequestOptions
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
  const timeoutMs = options?.timeoutMs ?? defaultTimeoutMs;
  const externalSignal = options?.signal;

  if (externalSignal?.aborted) {
    throw new ApiError({
      status: 0,
      endpoint,
      category: "CANCELLED",
      message: "Request was cancelled.",
    });
  }

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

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
    if (isAbort && !timedOut) {
      throw new ApiError({
        status: 0,
        endpoint,
        category: "CANCELLED",
        message: "Request was cancelled.",
      });
    }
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
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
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
  init: RequestInit | undefined,
  defaultTimeoutMs: number,
  options?: RequestOptions
): Promise<T> {
  const { res, body, endpoint } = await fetchWithTimeout(path, init, defaultTimeoutMs, options);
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
  health: async (options?: RequestOptions): Promise<HealthResponse> => {
    const { res, body, endpoint } = await fetchWithTimeout(
      "/health",
      undefined,
      API_TIMEOUTS.health,
      options
    );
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
  metadata: (options?: RequestOptions) =>
    requestJson<MetadataResponse>("/metadata", undefined, API_TIMEOUTS.metadata, options),
  marketSummary: (options?: RequestOptions) =>
    requestJson<MarketSummaryResponse>(
      "/market/summary",
      undefined,
      API_TIMEOUTS.marketSummary,
      options
    ),
  performance: (options?: RequestOptions) =>
    requestJson<PerformanceResponse>(
      "/models/performance",
      undefined,
      API_TIMEOUTS.performance,
      options
    ),
  predict: (property: PropertyInput, intervalLevel: IntervalLevel, options?: RequestOptions) =>
    requestJson<PredictionResponse>(
      "/predict",
      {
        method: "POST",
        body: JSON.stringify({ property, interval_level: intervalLevel }),
      },
      API_TIMEOUTS.predict,
      options
    ),
  explain: (property: PropertyInput, options?: RequestOptions) =>
    requestJson<ExplanationResponse>(
      "/explain",
      {
        method: "POST",
        body: JSON.stringify(property),
      },
      API_TIMEOUTS.explain,
      options
    ),
  predictBatch: (
    properties: Record<string, unknown>[],
    intervalLevel: IntervalLevel,
    options?: RequestOptions
  ) =>
    requestJson<BatchPredictionResponse>(
      "/predict/batch",
      {
        method: "POST",
        body: JSON.stringify({ properties, interval_level: intervalLevel }),
      },
      API_TIMEOUTS.predictBatch,
      options
    ),
};
