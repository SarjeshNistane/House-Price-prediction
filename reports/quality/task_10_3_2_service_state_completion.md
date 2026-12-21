# Task 10.3.2 — Independent Service States, Retry Controls & Resilience Report

**Branch:** `task-10-production-hardening` (local only; not merged or pushed to `main`)  
**Serving Model:** `models/estateiq_v1_conformal_model.joblib` (`v1.0.0-conformal`) — **untouched**  
**Date:** 2026-12-21  

## 1. Service-State Architecture & Failure Isolation
- **Independent initialization:** `App.tsx` loads `/health`, `/market/summary`, `/metadata`, and `/models/performance` via `Promise.allSettled(...)` — a failure in any analytics endpoint **never** locks out the estimator or reports the entire API offline.
- **Distinct `HTTP 503` `/health` semantics:** `estateApi.health()` returns the parsed `HealthResponse` JSON body on both `200` and `503` so the frontend distinguishes *reachable but model unready* from *unreachable network outage*.
- **SHAP isolation:** If `TreeExplainer` fails to initialize on startup, `/explain` now returns **`HTTP 503`** (`{"error": "explanation_unavailable", "message": "SHAP explanation service is currently unavailable."}`), while `/health` stays **`200`** (`full_prediction_service_ready=True`, `explanation_ready=False`) and `/predict` stays **`200`**. Unexpected runtime failures after initialization still return a safe **`HTTP 500`** (`explanation_failed`).

## 2. Independent Retry Controls Implemented
- **SHAP (`ResultsSection.tsx`):** `Retry Explanation` retries only `/explain` without clearing a valid prediction or resetting the form.
- **Market Summary (`MarketExplorer.tsx`):** `Retry Market Data` retries only `/market/summary`, disabled while retrying.
- **Performance (`PerformanceTabs.tsx`):** `Retry Performance` retries only `/models/performance`, disabled while retrying.
- **Batch CSV (`BatchPredictionModal.tsx`):** Explicit user-triggered retry only; preserves uploaded file, parsed preview, validation messages, and selected interval level.

## 3. Centralized `API_TIMEOUTS` Matrix (`frontend/src/lib/api.ts`)
`health`: `75,000 ms` · `healthLive`: `15,000 ms` · `healthReady`: `75,000 ms` · `metadata`: `20,000 ms` · `marketSummary`: `20,000 ms` · `performance`: `20,000 ms` · `predict`: `45,000 ms` · `explain`: `45,000 ms` · `predictBatch`: `90,000 ms`.

Handles pre-aborted signals, separates `CANCELLED` (non-retryable) from `TIMEOUT` (retryable), always clears timers, and removes abort event listeners on completion/error.

## 4. Regression & Verification Results (`67 / 67 PASSED`)
- `node --test frontend/tests/*.mjs` → **19 / 19 PASSED** (`151.69ms`)
- `npm --prefix frontend run typecheck` → **PASSED (`0` errors)**
- `npm --prefix frontend run build` → **PASSED (`881.41 kB` raw / `253.18 kB` gzip JS, `4.92s`)**
- `python -m unittest backend/tests/test_api.py -v` → **12 / 12 PASSED** (`0.710s`)
- `python -m unittest discover -s tests -v` → **36 / 36 PASSED** (`1.324s`)

*(CI updated in `.github/workflows/deploy-pages.yml` to run `node --test tests/*.mjs`.)*

## 5. Honest Public-Backend Status
- **Mocked / Local TestClient verification:** PASSED (`67 / 67`).
- **Real public Render API verification:** **BLOCKED** — Render backend has not been deployed yet and `VITE_API_BASE_URL` is not configured in GitHub Actions.
