# Task 10.3.2A — Final Service-State Completion & Resilience Acceptance Report

**Branch:** `task-10-production-hardening` (local only; not merged or pushed to `main`)  
**Serving Model:** `models/estateiq_v1_conformal_model.joblib` (`v1.0.0-conformal`) — **untouched**  
**Date:** 2026-12-21  

## 1. Completed Retry Controls
- **Health Retry (`TopNav.tsx` + `App.tsx`):** `handleRetryHealth()` retries **only `GET /health`**, disables while retrying, distinguishes *reachable but model unready* (`"Model Unready"`, using actual schema field `full_prediction_service_ready`) from *unreachable* (`"API Offline"`), and never reloads market/performance/metadata.
- **Metadata Retry (`FullEstimatorForm.tsx` + `App.tsx`):** `handleRetryMetadata()` retries **only `GET /metadata`**, preserves all form values & safe verified defaults, disables while retrying, and never disables unrelated website sections.
- **Preserved Retries:** `Retry Explanation` (`ResultsSection.tsx`), `Retry Market Data` (`MarketExplorer.tsx`), `Retry Performance` (`PerformanceTabs.tsx`), and explicit manual `BatchPredictionModal` submission (preserves CSV, preview, row counts, errors, and selected interval).

## 2. Schema Field Alignment
- Actual FastAPI `HealthResponse` field is **`full_prediction_service_ready`** (alongside `model_ready`, `conformal_ready`, `explanation_ready`) — verified verbatim in `backend/app/schemas/metadata.py` and consumed accurately by the frontend.

## 3. Deterministic Timeout & Cancellation Verification (`frontend/tests/timeout_behavior_test.mjs`)
- Never-resolving request aborts with **`TIMEOUT`** (`retryable: true`) and clears its timer.
- Caller-initiated abort produces **`CANCELLED`** (`retryable: false`, NOT `TIMEOUT`) and cleans both timer and abort listener.
- Pre-aborted signal prevents `fetch` execution completely.
- Successful response before timeout completes cleanly without later abort and clears its timer.

## 4. Regression & Acceptance Test Results (`71 / 71 PASSED`)
| Suite | Command | Result |
|---|---|---|
| Frontend unit tests | `node --test frontend/tests/*.mjs` | **23 / 23 PASSED** (`222.85ms`) |
| TypeScript check | `npm --prefix frontend run typecheck` | **PASSED (`0` errors)** |
| Production build | `npm --prefix frontend run build` | **PASSED** (`883.08 kB` raw / `253.59 kB` gzip JS, `5.56s`) |
| FastAPI API suite | `python -m unittest backend/tests/test_api.py -v` | **12 / 12 PASSED** (`0.706s`) |
| Python ML suite | `python -m unittest discover -s tests -v` | **36 / 36 PASSED** (`1.390s`) |

## 5. Honest Public-Backend Status & Limitations
- **Mocked / Local TestClient verification:** PASSED (`71 / 71`).
- **Live public Render API testing:** **BLOCKED** — Render backend has not been deployed yet and `VITE_API_BASE_URL` is not configured in GitHub Actions.
- **Note:** React component rendering uses the native Node test runner without adding heavy DOM/Testing-Library dependencies.
