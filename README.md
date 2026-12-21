# EstateIQ — Intelligent Indian House Price Prediction

**Live Frontend Demo (GitHub Pages):** https://sarjeshnistane.github.io/estateiq/  
**Serving Model:** `HistGradientBoostingRegressor` (`HGB_02`, version **`v1.0.0-conformal`**)  
**Target Cities:** Bangalore · Pune · Mumbai · Nagpur  

> **Honest Disclaimer:** EstateIQ estimates **historical scraped residential flat asking prices** from a dataset without verified listing observation dates (`juhibhojani/house-price`, Kaggle, CDLA-Sharing-1.0). Results do **not** represent verified registered transaction prices or validated current 2026 market prices.

---

## Highlights

- **Strict ML Pipeline (Tasks 01–06):**
  - Audited `187,531` raw rows → `28,829` target-city rows → removed `22,322` exact duplicates → **`6,318` eligible training-ready flats** (zero synthetic data, zero leakage).
  - Trained on `log1p(amount_inr)` using **16 validated features** (including `area_type` [`carpet` vs `super`], which drives a +25% to +44% median ₹/sq.ft. difference).
  - Group-aware `StratifiedGroupKFold` (`dev = 5,052`, untouched `test = 1,266`, **0 leaked groups**).
  - **Independent Test Results (v1.0.0):** `R² (log) = 0.8230` · `RMSE (log) = 0.3582 [0.3359, 0.3850]` · `WAPE = 27.46% [25.74%, 29.46%]` · `MedAE = ₹17.36 Lac`.
  - **Group-Aware Split Conformal Intervals (v1.0.0-conformal):** `80%` → `79.23%` · `90%` → `88.55%` · `95%` → `93.76%` empirical coverage on held-out test.
  - **Exact `shap.TreeExplainer`:** Grouped attributions across all 16 original features bound to the **exact same conformal serving estimator**.
  - **Transparent City Limitations:** Mumbai undercovers at `90%` nominal (`77.60%`, `n=183`); Nagpur has small sample size (`n=53` cal, `n=63` test, `R² = 0.176`).
- **FastAPI Backend (Task 07):** Modular REST API (`/health`, `/metadata`, `/predict`, `/predict/batch`, `/explain`, `/models/performance`, `/market/summary`).
- **React 19 + TypeScript Frontend (Task 08):** Editorial architecture inspired by luxury real-estate design references with full-width responsive layout, interactive 16-feature estimator, asymmetric conformal interval visualizer, Recharts SHAP & performance charts, accessible gallery lightbox, and RFC-4180 **Batch CSV modal** with formula-injection protection.
- **55 / 55 Automated Tests Passing:** `36` Python ML/pipeline + `10` FastAPI API + `9` frontend Batch CSV unit tests.

---

## Repository Structure

```text
├── backend/              # FastAPI service, Pydantic schemas, services & API tests
├── frontend/             # React 19 + TypeScript + Vite 6 + Tailwind CSS v4 app
├── src/                  # Cleaning, EDA, baseline training, validation, SHAP & conformal scripts
├── tests/                # Python ML, leakage, validation, conformal & SHAP tests
├── models/               # Serving conformal artifact (v1.0.0-conformal, 1.58 MB) & metadata
├── reports/              # Verified audit, EDA, modeling, validation, XAI & uncertainty reports
├── notebooks/            # Reproducible audit & EDA Jupyter notebooks
├── docs/                 # API & serving architecture documentation
├── Dockerfile            # Lean inference-only FastAPI production container
└── render.yaml           # One-click Render Blueprint for the FastAPI backend
```

*(Raw 106 MB CSV and processed datasets are intentionally excluded via `.gitignore`.)*

---

## Local Quick Start

### 1. Start the FastAPI Backend
```bash
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload
```
Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
App: `http://127.0.0.1:5173`

### 3. Run All Tests
```bash
python -m unittest discover -s tests -v
python -m unittest backend/tests/test_api.py -v
node --test frontend/tests/csv_test.mjs
```

---

## Connecting the Live Backend to GitHub Pages

The frontend demo deploys automatically to GitHub Pages via `.github/workflows/deploy-pages.yml`. To enable live predictions on the public demo:
1. Deploy this repo as a **Render** Web Service (using `render.yaml`, Docker runtime, `/health` check).
2. Add your Render URL as a GitHub Actions Repository Variable named `VITE_API_BASE_URL` and re-run the workflow.
3. Set `ESTATEIQ_ALLOWED_ORIGINS=https://sarjeshnistane.github.io` on Render.
