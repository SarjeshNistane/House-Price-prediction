/** Pure typed state-transition helpers for EstateIQ independent API services. */

import type { HealthResponse } from "../types/api";

export type ServiceStatus = "idle" | "loading" | "ready" | "unavailable" | "retrying";
export type ConnectivityStatus = "checking" | "reachable" | "unreachable";

export interface IndependentServiceState {
  connectivity: ConnectivityStatus;
  predictionReady: boolean;
  shapReady: boolean;
  metadata: { status: ServiceStatus; error: string | null };
  market: { status: ServiceStatus; error: string | null };
  performance: { status: ServiceStatus; error: string | null };
  shap: { status: ServiceStatus; error: string | null };
  hasPrediction: boolean;
  predictionError: string | null;
}

export function createInitialServiceState(): IndependentServiceState {
  return {
    connectivity: "checking",
    predictionReady: false,
    shapReady: false,
    metadata: { status: "loading", error: null },
    market: { status: "loading", error: null },
    performance: { status: "loading", error: null },
    shap: { status: "idle", error: null },
    hasPrediction: false,
    predictionError: null,
  };
}

export function applyHealthResponse(
  state: IndependentServiceState,
  health: HealthResponse
): IndependentServiceState {
  return {
    ...state,
    connectivity: "reachable",
    predictionReady: Boolean(health.full_prediction_service_ready),
    shapReady: Boolean(health.explanation_ready),
  };
}

export function applyHealthNetworkFailure(
  state: IndependentServiceState
): IndependentServiceState {
  return {
    ...state,
    connectivity: "unreachable",
    predictionReady: false,
    shapReady: false,
  };
}

export function applyServiceUpdate(
  state: IndependentServiceState,
  service: "metadata" | "market" | "performance" | "shap",
  status: ServiceStatus,
  error: string | null = null
): IndependentServiceState {
  return {
    ...state,
    [service]: { status, error },
  };
}

export function applyPredictionResult(
  state: IndependentServiceState,
  ok: boolean,
  error: string | null = null
): IndependentServiceState {
  if (ok) {
    return { ...state, hasPrediction: true, predictionError: null };
  }
  return {
    ...state,
    hasPrediction: false,
    predictionError: error ?? "Prediction failed",
    shap: { status: "idle", error: null },
  };
}

export function isEstimatorEnabled(state: IndependentServiceState): boolean {
  return state.connectivity === "reachable" && state.predictionReady;
}
