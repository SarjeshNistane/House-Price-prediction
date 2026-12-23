<div align="center">

# EstateIQ
### Intelligent Indian House Price Prediction

*End-to-end machine learning & full-stack real-estate valuation across **Bangalore · Pune · Mumbai · Nagpur***

<p>
  <a href="https://sarjeshnistane.github.io/House-Price-prediction/">
    <img src="https://img.shields.io/badge/Live_Demo-GitHub_Pages-2563EB?style=flat-square&logo=github" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Model-HGB__02_v1.0.0--conformal-0F766E?style=flat-square" alt="Model Version" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React_19_+_TS-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Tests-55%2F55_Passing-16A34A?style=flat-square" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/Dataset-CDLA--Sharing--1.0-475569?style=flat-square" alt="Dataset License" />
</p>

<p>
  <a href="https://sarjeshnistane.github.io/House-Price-prediction/"><strong>Launch Live Demo ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="#visual-preview"><strong>Visual Preview</strong></a>
  &nbsp;·&nbsp;
  <a href="#model-performance--uncertainty-quantification"><strong>Model Metrics</strong></a>
  &nbsp;·&nbsp;
  <a href="#api-reference-task-07"><strong>API Docs</strong></a>
  &nbsp;·&nbsp;
  <a href="#local-quick-start"><strong>Quick Start</strong></a>
</p>

</div>

---

**EstateIQ** combines a strict, zero-leakage `HistGradientBoostingRegressor` pipeline (`1.58 MB` serving artifact) with **group-aware split conformal prediction intervals** and exact **SHAP TreeExplainer** attributions—served via a modular **FastAPI** backend and an editorial **React 19 + TypeScript** interface.

> [!IMPORTANT]
> **Honest Disclaimer:** EstateIQ estimates **historical scraped residential flat asking prices** from a dataset without verified listing observation dates (`juhibhojani/house-price`, Kaggle, CDLA-Sharing-1.0). Results do **not** represent verified registered transaction prices or validated current 2026 market prices.


## System Overview

EstateIQ separates offline ML research, artifact validation, inference serving, and UI presentation into clean, testable layers:

| Layer | Technology Stack | Core Responsibility |
| :--- | :--- | :--- |
| **ML Pipeline (`src/`)** | Python, scikit-learn, SHAP | Data auditing, deduplication, `StratifiedGroupKFold` validation, conformal calibration, and exact SHAP attribution |
| **Model Artifact (`models/`)** | `HGB_02` (`v1.0.0-conformal`, `1.58 MB`) | Single serialized conformal serving estimator for point predictions, asymmetric intervals, and SHAP explanations |
| **Inference API (`backend/`)** | FastAPI, Pydantic, Uvicorn, Docker | Low-latency REST endpoints for single/batch valuation, XAI breakdowns, model metrics, and market summaries |
| **Web Client (`frontend/`)** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Recharts | Responsive real-estate UI with 16-feature estimator, conformal interval visualizer, SHAP charts, and secure Batch CSV processing |

---

## Visual Preview

### 1. Editorial Landing & Quick Estimator
*City selector, instant asking-price estimator card, and historical median benchmarks.*

<p align="center">
  <img src="https://github.com/user-attachments/assets/d5024603-b1c1-4c05-bbec-6285afb3ad21" alt="EstateIQ Landing & Quick Estimator" width="100%" />
</p>

---

### 2. 16-Feature Estimator & Conformal Interval Output
*Full 16-feature property configuration with selectable **80% / 90% / 95%** conformal confidence levels and live valuation output.*

<p align="center">
  <img src="https://github.com/user-attachments/assets/f3f710e1-4021-41b0-82bd-61a4fa5201ba" alt="16-Feature Estimator & Conformal Output" width="100%" />
</p>

---

### 3. Unified Pipeline & Editorial Overview
*End-to-end model flow, independent held-out test metrics (`1,266` homes), and curated architectural gallery.*

<p align="center">
  <img src="https://github.com/user-attachments/assets/c8478b56-d3ab-4e8e-8284-9319cab170af" alt="Unified Pipeline & Editorial Overview" width="100%" />
</p>

---

### 4. Supported-City Market Explorer
*City-wise median asking prices, ₹/sq.ft. rates, carpet-area share, and transparent sample-size warnings.*

<p align="center">
  <img src="https://github.com/user-attachments/assets/118f7495-c6e9-41d0-bcd3-cff026476894" alt="Supported-City Market Explorer" width="100%" />
</p>

## Machine Learning Pipeline (Tasks 01–06)

The modeling workflow prioritizes **data hygiene, zero synthetic augmentation, and zero group leakage** over inflated offline metrics:

### 1. Data Auditing & Funnel
| Pipeline Stage | Row Count | Notes |
| :--- | :---: | :--- |
| Raw Scraped Dataset | `187,531` | Unfiltered Kaggle flat listings |
| Target-City Filtering | `28,829` | Scoped strictly to Bangalore, Pune, Mumbai, and Nagpur |
| Exact Deduplication | `-22,322` | Removed exact duplicate listings to prevent train/test memorization |
| **Eligible Training-Ready Flats** | **`6,318`** | Zero synthetic data, zero leakage |

### 2. Feature Engineering & Target Formulation
- **Target Transformation:** Trained on `log1p(amount_inr)` to stabilize right-skewed Indian property price distributions and optimize relative pricing accuracy.
- **Validated Feature Set:** Uses **16 validated features**, explicitly modeling `area_type` (`carpet` vs. `super`), which drives a **+25% to +44% median ₹/sq.ft. difference** across target markets.
- **Leakage-Free Splitting:** Evaluated via group-aware `StratifiedGroupKFold` (`dev = 5,052`, untouched held-out `test = 1,266`, **0 leaked groups**).

---

## Model Performance & Uncertainty Quantification

### Independent Held-Out Test Results (`v1.0.0`)
Evaluated strictly on the untouched `1,266`-row test split with bootstrapped confidence intervals:

| Metric | Test Score | 95% Confidence Interval | Interpretation |
| :--- | :---: | :---: | :--- |
| **R² (log scale)** | `0.8230` | — | Explains 82.3% of log-price variance |
| **RMSE (log scale)** | `0.3582` | `[0.3359, 0.3850]` | Log-space error dispersion |
| **WAPE** | `27.46%` | `[25.74%, 29.46%]` | Weighted absolute percentage error in INR |
| **MedAE** | `₹17.36 Lac` | — | Typical median absolute error per flat |

### Group-Aware Split Conformal Intervals (`v1.0.0-conformal`)
Because point estimates alone are insufficient for real-estate decisions, EstateIQ outputs **asymmetric price intervals** calibrated via group-aware split conformal prediction:

| Nominal Coverage | Empirical Test Coverage | Calibration Status |
| :---: | :---: | :--- |
| **80%** | `79.23%` | Well-calibrated (`-0.77%` delta) |
| **90%** | `88.55%` | Closely aligned (`-1.45%` delta) |
| **95%** | `93.76%` | Closely aligned (`-1.24%` delta) |

---

## Explainability & Transparent Limitations

### Exact Model Explainability
- Powered by **`shap.TreeExplainer`**, computing exact grouped feature attributions across all **16 original features**.
- Bound directly to the **exact same conformal serving estimator** (`v1.0.0-conformal`) so every explanation is 100% faithful to the live prediction.

### Known City-Level Limitations
In the interest of statistical honesty, per-city diagnostics are documented and surfaced clearly:
- **Mumbai:** Undercovers at the `90%` nominal conformal level (`77.60%` empirical coverage, `n = 183`), reflecting higher micro-market price volatility.
- **Nagpur:** Constrained by a small sample size (`n = 53` calibration, `n = 63` test; `R² = 0.176`), meaning estimates for Nagpur carry noticeably higher uncertainty than tier-1 cities.

---

## API Reference (Task 07)

The FastAPI backend exposes a modular, schema-validated REST interface. Interactive Swagger documentation is available locally at `http://127.0.0.1:8000/docs`.

| Endpoint | Description |
| :--- | :--- |
| `/health` | Service liveness check and serving artifact readiness status |
| `/metadata` | Model version (`v1.0.0-conformal`), feature schemas, and supported city metadata |
| `/predict` | Single-property valuation with point estimate and conformal prediction intervals |
| `/predict/batch` | Multi-property batch valuation supporting bulk CSV workflows |
| `/explain` | Exact `shap.TreeExplainer` grouped attributions across all 16 input features |
| `/models/performance` | Verified held-out test metrics and conformal coverage diagnostics |
| `/market/summary` | City-level aggregated market statistics from the audited dataset |

---

## Frontend Architecture (Task 08)

Built with **React 19, TypeScript, Vite 6, and Tailwind CSS v4**, the frontend features an editorial layout inspired by luxury real-estate design references:

- **Interactive 16-Feature Estimator:** Full-width responsive valuation form tailored to Indian flat specifications (including `carpet` vs. `super` area).
- **Asymmetric Conformal Interval Visualizer:** Clear visual range representation communicating uncertainty alongside point estimates.
- **Explainability & Performance Dashboards:** Interactive **Recharts** visualizations for per-property SHAP attributions and model benchmark metrics.
- **RFC-4180 Batch CSV Modal:** Client-side CSV ingestion and export with built-in **formula-injection protection** for enterprise spreadsheet safety.
- **Accessible Gallery Lightbox:** Keyboard-friendly visual inspection of curated property and architectural references.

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

### Prerequisites
- **Python 3.10+** (for backend & ML test suite)
- **Node.js 18+ / npm** (for React 19 frontend & CSV unit tests)

### 1. Start the FastAPI Backend
```bash
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload
```
- **API Base URL:** `http://127.0.0.1:8000`
- **Swagger UI:** `http://127.0.0.1:8000/docs`

### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
- **Web App:** `http://127.0.0.1:5173`

### 3. Run Backend via Docker *(Optional)*
```bash
docker build -t estateiq-api .
docker run -p 8000:8000 estateiq-api
```

---

## Testing & Quality Assurance

EstateIQ maintains **55 / 55 automated tests passing** across the ML pipeline, REST API, and frontend CSV parser:

| Test Suite | Count | Coverage Scope | Command |
| :--- | :---: | :--- | :--- |
| **Python ML & Pipeline** | `36` | Leakage checks, data cleaning, conformal intervals, SHAP consistency | `python -m unittest discover -s tests -v` |
| **FastAPI Backend API** | `10` | Endpoint contracts, validation schemas, inference responses | `python -m unittest backend/tests/test_api.py -v` |
| **Frontend Batch CSV** | `9` | RFC-4180 parsing and CSV formula-injection protection | `node --test frontend/tests/` |

Run all suites locally:
```bash
python -m unittest discover -s tests -v
python -m unittest backend/tests/test_api.py -v
node --test frontend/tests/
```

---

## Deployment & Live Backend Setup

The frontend demo deploys automatically to **GitHub Pages** via `.github/workflows/deploy-pages.yml`. To connect live predictions to the public demo:

1. **Deploy the Backend:** Deploy this repository as a **Render** Web Service using the included `render.yaml` Blueprint (Docker runtime with `/health` check).
2. **Configure Frontend Variable:** Add your Render service URL as a GitHub Actions Repository Variable named `VITE_API_BASE_URL` and re-run the `deploy-pages.yml` workflow.
3. **Enable CORS:** Set the following environment variable on Render:
   ```text
   ESTATEIQ_ALLOWED_ORIGINS=[https://sarjeshnistane.github.io](https://sarjeshnistane.github.io)
   ```

---

## Data Attribution & Disclaimer

- **Source Dataset:** [`juhibhojani/house-price`](https://www.kaggle.com/datasets/juhibhojani/house-price) (Kaggle)
- **Dataset License:** `CDLA-Sharing-1.0`
- **Usage Notice:** All model outputs are statistical estimates derived from historical scraped asking prices without verified observation dates and should not be used as legal appraisals or guaranteed 2026 market valuations.
