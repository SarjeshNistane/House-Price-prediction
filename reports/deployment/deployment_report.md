# Task 09 — EstateIQ Production Deployment & Readiness Report

**Branch:** `task-09-production-deployment` (local Git repo initialized; not pushed to any remote yet)  
**Serving Model:** `models/estateiq_v1_conformal_model.joblib` (`1,660,562` bytes / `1.58 MB`)  
**Serving Metadata:** `models/estateiq_v1_conformal_metadata.json` (`6,931` bytes / `6.8 KB`)  
**Serving Model Version:** `v1.0.0-conformal`  
**Date:** 2026-12-21  

> [!IMPORTANT]
> **Honest Public-Deployment Status:**  
> Public cloud URLs are **NOT live yet**. While the GitHub CLI (`gh`) is authenticated as `SarjeshNistane`, **no GitHub remote repository exists yet** and **no Render, Vercel, Netlify, or Docker hosting CLI/credentials are installed** on this machine. No fake or unverified public URLs are claimed below.

---

## 1. Selected Production Architecture

| Layer | Recommended Provider | Reason |
|---|---|---|
| **Backend (FastAPI)** | **Render** (Docker Web Service via `render.yaml`) | Native Docker support, automatic `/health` checks, `$PORT` binding, tiny `1.58 MB` model artifact fits effortlessly, free tier available. |
| **Frontend (React/Vite)** | **Vercel** (`frontend/vercel.json`) or **Netlify** (`frontend/netlify.toml`) | Zero-config Vite 6 static hosting, HTTPS CDN, SPA rewrites, clean env-driven `VITE_API_BASE_URL`. |

## 2. Production Configuration Files Created

| File | Purpose |
|---|---|
| [Dockerfile](../../Dockerfile) | Lean inference-only Python 3.10-slim container copying **only** `backend/`, `src/extrapolation.py`, `models/estateiq_v1_conformal_*`, and the 6 small aggregate report files (zero raw datasets, notebooks, or unused Task 05 model artifacts). Runs `uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}` (no `--reload`). |
| [.dockerignore](../../.dockerignore) | Excludes `data/`, `notebooks/`, `frontend/`, `tests/`, `docs/`, `models/experiments/`, `models/final/`, `.env*`. |
| [render.yaml](../../render.yaml) | Render Blueprint with `healthCheckPath: /health` and explicit `ESTATEIQ_ALLOWED_ORIGINS` env var (`sync: false`). |
| [frontend/vercel.json](../../frontend/vercel.json) | Vercel Vite static build + SPA rewrite config. |
| [frontend/netlify.toml](../../frontend/netlify.toml) | Netlify Vite static build + SPA redirect config. |
| [.gitignore](../../.gitignore) | Prevents committing `data/raw/` (106 MB), `data/processed/`, `models/experiments/`, `models/final/`, `.env*`, `node_modules/`, `dist/`. |
| [.env.example](../../.env.example) | Backend production env-var template (zero secrets). |
| [frontend/.env.example](../../frontend/.env.example) | Frontend `VITE_API_BASE_URL` template (zero secrets). |
| [backend/requirements.txt](../../backend/requirements.txt) | **Exact pinned versions** matching the serialized conformal artifact (`scikit-learn==1.7.2`, `numpy==2.2.6`, `pandas==2.3.3`, `scipy==1.15.3`, `joblib==1.6.0`, `shap==0.49.1`, `fastapi==0.141.1`, `uvicorn==0.52.4`, `pydantic==2.13.5`, `httpx==0.28.1`, `python-multipart==0.0.32`). |

## 3. Environment Variable Names (No Secrets)

- **Backend:** `ESTATEIQ_ALLOWED_ORIGINS`, `ESTATEIQ_MAX_BATCH_SIZE`, `ESTATEIQ_CONFORMAL_MODEL_PATH`, `ESTATEIQ_CONFORMAL_META_PATH`, `ESTATEIQ_REPORTS_DIR`.
- **Frontend:** `VITE_API_BASE_URL` (public browser variable — never store private keys here).

## 4. Final Verification & Regression Test Results

| Check | Command | Result |
|---|---|---|
| **Python ML & Pipeline Suite** | `python -m unittest discover -s tests -v` | **36 / 36 PASSED** (`1.372s`) |
| **FastAPI Backend Suite** | `python -m unittest backend/tests/test_api.py -v` | **10 / 10 PASSED** (`0.294s`) |
| **Frontend Batch CSV Suite** | `node --test frontend/tests/csv_test.mjs` | **9 / 9 PASSED** (`133.9ms`) |
| **TypeScript Typecheck** | `npm --prefix frontend run typecheck` | **PASSED (`0` errors)** |
| **Vite Production Build** | `npm --prefix frontend run build` | **PASSED (`5.90s`)** |

**Total Automated Tests Passed: `55 / 55`.**

## 5. Production Bundle Sizes (`frontend/dist/`)

| Asset | Uncompressed | Gzip-Compressed |
|---|---:|---:|
| `dist/index.html` | `0.79 kB` | `0.44 kB` |
| `dist/assets/index-Da-0KQ61.css` | `41.99 kB` | `7.94 kB` |
| **`dist/assets/index-CmFrTDY3.js`** | **`875.43 kB`** | **`251.52 kB`** |

## 6. Operational Caveats & Security Checklist

- **No secrets committed:** Verified via `.gitignore` and `.env.example` templates.
- **CORS:** Explicit `ESTATEIQ_ALLOWED_ORIGINS` (no wildcard credentials).
- **Render Free-Tier Cold Start:** Expect ~30–60s cold-start latency after idle periods on free instances while `shap` and the `1.58 MB` conformal model load.
- **Model/Data Integrity:** Serving strictly uses `v1.0.0-conformal`; historical asking-price disclosures, no-timestamp caveats, Mumbai undercoverage (`77.60%` at `90%` nominal, `n=183`), and Nagpur low-sample (`n=63` test, `R²=0.176`) warnings are preserved.
- **Incomplete Steps (Require User Authorization):**
  1. Push branch `task-09-production-deployment` to a GitHub repository.
  2. Create a **Render** Web Service from `render.yaml` (Docker) and record the public backend URL.
  3. Create a **Vercel** or **Netlify** site pointing to `frontend/` with `VITE_API_BASE_URL=<render-url>`, then set `ESTATEIQ_ALLOWED_ORIGINS=<frontend-url>` on Render.
  4. Re-verify all 7 endpoints, CORS preflight, and live browser screenshots at `1440/1280/1024/768/390/360px` against the live public URLs.
