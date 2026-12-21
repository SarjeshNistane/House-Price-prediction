# Task 10.3.2B — Service-State Logic Acceptance Tests Report

**Branch:** `task-10-production-hardening` (local only; not merged or pushed to `main`)  
**Serving Model:** `models/estateiq_v1_conformal_model.joblib` (`v1.0.0-conformal`) — **untouched**  
**Date:** 2026-12-21  

## 1. Pure Service-State Module
- Added [serviceState.ts](../../frontend/src/lib/serviceState.ts) modeling `connectivity`, `predictionReady`, `shapReady`, `metadata`, `market`, `performance`, `shap`, `hasPrediction`, and `predictionError` with pure typed transitions (`applyHealthResponse`, `applyHealthNetworkFailure`, `applyServiceUpdate`, `applyPredictionResult`, `isEstimatorEnabled`).

## 2. Failure-Isolation Acceptance Tests (`frontend/tests/service_state_test.mjs`)
All **9 tests PASSED** in the native Node test runner:
- **Test A (Market fails, Health OK):** Estimator remains enabled; `market.status === "unavailable"`.
- **Test B (Performance fails, Health OK):** Estimator remains enabled; `performance.status === "unavailable"`.
- **Test C (Metadata fails, Health OK):** Connectivity stays reachable, `metadata.status === "unavailable"`, estimator stays enabled.
- **Test D (`HTTP 503`, `full_prediction_service_ready=false`):** `connectivity === "reachable"`, `predictionReady === false`, estimator disabled.
- **Test E (Network failure):** `connectivity === "unreachable"`, estimator disabled.
- **Test F (Prediction OK, SHAP fails):** `hasPrediction === true`, `predictionError === null`, `shap.status === "unavailable"`.
- **Test G (Prediction OK, Market & Performance fail):** Estimator enabled, `hasPrediction === true`, both analytics sections independently unavailable.
- **Retry Isolation:** Retrying `performance` preserves `market`, `hasPrediction`, and `shap` states untouched.
- **Stale SHAP Clear on Prediction Failure:** Failed prediction resets `shap.status` to `"idle"`.

## 3. Complete Regression Results (`80 / 80 PASSED`)
| Suite | Command | Result |
|---|---|---|
| Frontend unit & state acceptance tests | `node --test frontend/tests/*.mjs` | **32 / 32 PASSED** (`213.60ms`) |
| TypeScript check | `npm --prefix frontend run typecheck` | **PASSED (`0` errors)** |
| Vite production build | `npm --prefix frontend run build` | **PASSED** (`883.08 kB` raw / `253.59 kB` gzip JS, `4.94s`) |
| FastAPI API suite | `python -m unittest backend/tests/test_api.py -v` | **12 / 12 PASSED** |
| Python ML suite | `python -m unittest discover -s tests -v` | **36 / 36 PASSED** (`1.287s`) |

## 4. Test Scope Distinction & Limitations
- **Unit / pure state-transition tests:** PASSED (`32 / 32`). These verify deterministic state logic and timeout/CSV contracts; they do **not** replace full rendered-browser E2E tests.
- **Local FastAPI TestClient tests:** PASSED (`12 / 12`).
- **Live public Render API tests:** **BLOCKED** (Render backend has not been deployed yet and `VITE_API_BASE_URL` is not configured in GitHub Actions).
