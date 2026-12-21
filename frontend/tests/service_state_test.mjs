import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyHealthNetworkFailure,
  applyHealthResponse,
  applyPredictionResult,
  applyServiceUpdate,
  createInitialServiceState,
  isEstimatorEnabled,
} from "../src/lib/serviceState.ts";

const HEALTH_OK = {
  api_status: "ok",
  model_loaded: true,
  model_ready: true,
  conformal_ready: true,
  explanation_ready: true,
  full_prediction_service_ready: true,
  model_version: "1.0.0-conformal",
  artifact_available: true,
};

const HEALTH_503_UNREADY = {
  api_status: "degraded",
  model_loaded: false,
  model_ready: false,
  conformal_ready: false,
  explanation_ready: false,
  full_prediction_service_ready: false,
  model_version: null,
  artifact_available: false,
};

test("Test A — Health succeeds, market summary fails", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyServiceUpdate(s, "market", "unavailable", "Market endpoint 500");
  assert.equal(s.connectivity, "reachable");
  assert.equal(isEstimatorEnabled(s), true);
  assert.equal(s.market.status, "unavailable");
  assert.equal(s.market.error, "Market endpoint 500");
});

test("Test B — Health succeeds, performance fails", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyServiceUpdate(s, "performance", "unavailable", "Performance timeout");
  assert.equal(isEstimatorEnabled(s), true);
  assert.equal(s.performance.status, "unavailable");
  assert.equal(s.market.status, "loading");
});

test("Test C — Health succeeds, metadata fails", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyServiceUpdate(s, "metadata", "unavailable", "Metadata 503");
  assert.equal(s.connectivity, "reachable");
  assert.equal(s.metadata.status, "unavailable");
  assert.equal(s.metadata.error, "Metadata 503");
  assert.equal(isEstimatorEnabled(s), true);
});

test("Test D — Health returns HTTP 503 with full_prediction_service_ready=false", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_503_UNREADY);
  assert.equal(s.connectivity, "reachable");
  assert.equal(s.predictionReady, false);
  assert.equal(isEstimatorEnabled(s), false);
});

test("Test E — Health fails due to network disconnection", () => {
  let s = createInitialServiceState();
  s = applyHealthNetworkFailure(s);
  assert.equal(s.connectivity, "unreachable");
  assert.equal(s.predictionReady, false);
  assert.equal(isEstimatorEnabled(s), false);
});

test("Test F — Prediction succeeds, SHAP fails", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyPredictionResult(s, true);
  s = applyServiceUpdate(s, "shap", "unavailable", "explanation_unavailable");
  assert.equal(s.hasPrediction, true);
  assert.equal(s.predictionError, null);
  assert.equal(s.shap.status, "unavailable");
});

test("Test G — Prediction succeeds, market and performance both fail", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyServiceUpdate(s, "market", "unavailable", "Market failed");
  s = applyServiceUpdate(s, "performance", "unavailable", "Performance failed");
  s = applyPredictionResult(s, true);
  assert.equal(isEstimatorEnabled(s), true);
  assert.equal(s.hasPrediction, true);
  assert.equal(s.market.status, "unavailable");
  assert.equal(s.performance.status, "unavailable");
});

test("Retry isolation — retrying one service preserves all unrelated service states", () => {
  let s = createInitialServiceState();
  s = applyHealthResponse(s, HEALTH_OK);
  s = applyPredictionResult(s, true);
  s = applyServiceUpdate(s, "market", "ready");
  s = applyServiceUpdate(s, "performance", "unavailable", "temp fail");
  s = applyServiceUpdate(s, "shap", "unavailable", "shap fail");

  // Retry ONLY performance
  s = applyServiceUpdate(s, "performance", "retrying", null);
  assert.equal(s.performance.status, "retrying");
  assert.equal(s.market.status, "ready");
  assert.equal(s.hasPrediction, true);
  assert.equal(s.shap.status, "unavailable");

  // Performance retry succeeds
  s = applyServiceUpdate(s, "performance", "ready", null);
  assert.equal(s.performance.status, "ready");
  assert.equal(s.performance.error, null);
  assert.equal(s.shap.status, "unavailable");
});

test("Prediction failure clears stale SHAP state", () => {
  let s = createInitialServiceState();
  s = applyServiceUpdate(s, "shap", "ready");
  s = applyPredictionResult(s, false, "Backend 500");
  assert.equal(s.hasPrediction, false);
  assert.equal(s.predictionError, "Backend 500");
  assert.equal(s.shap.status, "idle");
});
