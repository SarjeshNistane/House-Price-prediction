# EstateIQ — Task 04: Baseline & Pooled Multi-City Regression Report

**Pipeline Script:** [src/train_baseline.py](../../src/train_baseline.py)  
**Validation Tests:** [tests/test_modeling_pipeline.py](../../tests/test_modeling_pipeline.py) (**10/10 PASSED**)  
**Target:** `log1p_amount_inr` (`y = log1p(amount_inr)`, total property **asking price** in INR — *not* verified transaction value or 2026 market price)  
**Date:** 2026-12-21  
**Status:** Development CV complete — **independent test set (`n = 1,266`) remains strictly UNTOUCHED for Task 05**

---

## 1. Feature Schema (16 Core Features, Leakage-Free)

- **Numeric (7):** `area_sqft`, `bhk`, `bathroom_num`, `balcony_num`, `floor_num`, `total_floors`, `parking_covered`
  - Preprocessing: `SimpleImputer(strategy="median", add_indicator=True)` (+ `StandardScaler()` for linear models only) fitted strictly inside each training fold.
- **Binary indicators (3):** `overlooking_park`, `overlooking_pool`, `overlooking_main_road`
- **Categorical (6):** `city`, `area_type`, `furnishing`, `transaction`, `facing`, `ownership`
  - Preprocessing: `SimpleImputer(strategy="constant", fill_value="Unknown")` + `OneHotEncoder(handle_unknown="ignore")`.
- **Excluded / Forbidden:** `amount_inr`, `log1p_amount_inr`, `Price (in rupees)`, `Description`, `Index`, `title_raw`, `society_raw`, `locality_candidate`, `parking_open` (96.2% missing), `group_id`, `row_id`, `partition`, `cv_fold`.
- **Ablation-only features:** `floor_ratio`, `parking_invalid_flag`, `property_type`.

---

## 2. Group-Aware Partitioning & Fold Distribution

A **Union-Find** group builder unified:
1. All rows sharing near-duplicate key `(city, title_raw, area_sqft, amount_inr)`.
2. All rows colliding on the reduced modeling feature set.

Result: **6,318 eligible rows → 6,081 unique groups**. Zero groups cross `dev`/`test` or CV folds (verified by automated tests).

- **Outer Split (`StratifiedGroupKFold`, 5-fold, `random_state=42`, stratified on `city + price_quantile`):**
  - **Development Set (`dev`):** **5,052 rows (80.0%)** — used for 5-fold grouped CV & experimental model fitting.
  - **Independent Test Set (`test`):** **1,266 rows (20.0%)** — **UNTOUCHED**.

| Partition | Bangalore | Pune | Mumbai | Nagpur | Total |
|---|---:|---:|---:|---:|---:|
| `dev` (80.0%) | 2,336 | 1,742 | 725 | 249 | **5,052** |
| `test` (20.0%, untouched) | 588 | 432 | 183 | 63 | **1,266** |

| CV Fold (`dev` only) | Bangalore | Pune | Mumbai | Nagpur |
|---|---:|---:|---:|---:|
| Fold 0 | 463 | 347 | 142 | 54 |
| Fold 1 | 469 | 347 | 143 | 46 |
| Fold 2 | 457 | 346 | 149 | 51 |
| Fold 3 | 471 | 349 | 148 | 47 |
| Fold 4 | 476 | 353 | 143 | 51 |

Full manifest: [split_manifest.csv](split_manifest.csv).

---

## 3. 5-Fold Grouped CV Model Comparison (`dev` Set, Core Features)

*Optional dependency note:* `CatBoostRegressor` was **not installed** in this environment and was cleanly skipped so the pipeline remains reproducible without optional binary dependencies.

| Model | RMSE (log) | R² (log) | MAE (log) | MedAE (INR) | MAE (INR) | WAPE (%) | MAPE (%) | ±20% Acc | Runtime (s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **`HistGradientBoostingRegressor`** | **`0.3561 ± 0.0152`** | **`0.8229`** | **`0.2624`** | ₹16.74L | ₹43.31L | 29.01% | **27.41%** | 49.68% | 2.92 |
| **`RandomForestRegressor`** | `0.3617 ± 0.0152` | `0.8174` | `0.2653` | **₹16.64L** | **₹43.29L** | **28.98%** | 27.84% | **50.20%** | 2.40 |
| `DecisionTreeRegressor` | `0.3961 ± 0.0121` | `0.7808` | `0.2947` | ₹19.07L | ₹48.30L | 32.35% | 31.33% | 45.27% | 0.20 |
| `Lasso` (α=0.001) | `0.4639 ± 0.0527` | `0.6979` | `0.3258` | ₹20.11L | ₹11,828L* | 7,478%* | 764%* | 41.37% | 0.17 |
| `Ridge` (α=1.0) | `0.4651 ± 0.0532` | `0.6962` | `0.3266` | ₹20.42L | ₹13,572L* | 8,580%* | 873%* | 41.29% | 0.16 |
| `LinearRegression` | `0.4653 ± 0.0533` | `0.6960` | `0.3267` | ₹20.43L | ₹13,743L* | 8,688%* | 884%* | 41.25% | 0.19 |
| `DummyRegressor` (median) | `0.8562 ± 0.0232` | `-0.0235` | `0.6513` | ₹39.24L | ₹95.29L | 63.76% | 65.46% | 21.36% | 0.14 |

*\*Why linear INR metrics exploded:* On the flagged **40,000 sq.ft. Bangalore Studio** anomaly, linear models extrapolate linearly in `log` space, so `expm1(predicted_log)` explodes exponentially into billions of rupees. Tree ensembles naturally bound leaf predictions and remain immune.

---

## 4. INR Retransformation Strategy (Direct vs. Duan Smearing)

Training-fold-only Duan smearing factors (`mean(exp(y - y_hat))`) were tested strictly without touching test residuals:

- `HistGradientBoostingRegressor`: direct WAPE = **29.01%** vs. smearing (factor `1.0388`) WAPE = `29.36%`.
- `RandomForestRegressor`: direct WAPE = **28.98%** vs. smearing (factor `1.0262`) WAPE = `29.11%`.

**Recommendation:** Report **direct `expm1(predicted_log_price)`** as the **conditional central (geometric-mean / median) asking-price estimate**, NOT the arithmetic mean. Smearing slightly inflates bulk mid-range errors and worsens WAPE.

---

## 5. City-Wise CV Performance (`HistGradientBoostingRegressor`)

| City | n (`dev`) | R² (log) | RMSE (log) | MAE (INR) | MedAE (INR) | WAPE (%) | ±20% Acc |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Pune** | 1,742 | **0.8302** | 0.3264 | ₹27.43L | ₹12.38L | **25.73%** | 50.86% |
| **Bangalore** | 2,336 | 0.7542 | 0.3514 | ₹38.17L | ₹16.40L | 28.61% | **51.28%** |
| **Mumbai** | 725 | 0.7685 | **0.4409** | ₹1.07 Cr | ₹49.36L | **32.12%** | **42.21%** |
| **Nagpur** | 249 | **0.6147** | 0.3261 | ₹15.73L | ₹10.74L | 26.72% | 48.19% |

*Equal reliability cannot be claimed across cities:* **Mumbai** has the highest relative error (WAPE 32.1%, only 42.2% within ±20%) because micro-locality dominates Mumbai prices; **Nagpur** has the lowest R² (0.6147) and smallest sample size (249 `dev` rows).

---

## 6. Controlled Ablation Studies (`HistGradientBoostingRegressor`)

| Experiment | `n_dev` | Features | RMSE (log) | R² (log) | WAPE (%) | ±20% Acc | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|
| **A: Core features (baseline)** | 5,052 | 16 | `0.3561` | `0.8229` | `29.01%` | `49.68%` | Reference |
| **B: + `floor_ratio`** | 5,052 | 17 | `0.3576` (+0.0015) | `0.8214` | `28.91%` | `49.35%` | Exclude (slightly worse RMSE) |
| **C: + `parking_invalid_flag`** | 5,052 | 17 | `0.3562` (+0.0001) | `0.8228` | `28.99%` | `49.68%` | Exclude (data-quality noise) |
| **D: + `property_type`** | 5,052 | 17 | `0.3560` (-0.0001) | `0.8229` | `28.98%` | `49.68%` | Exclude (negligible, 99.6% Flat) |
| **E: − `area_type`** | 5,052 | 15 | **`0.3684` (+0.0123)** | **`0.8103`** | **`29.72%`** | **`48.59%`** | **KEEP `area_type` (decisive!)** |
| **F: − 40k sq.ft. anomaly** | 5,051 | 16 | `0.3551` (-0.0010) | `0.8235` | `28.89%` | `49.75%` | Tree model is robust; keep flagged |

---

## 7. Candidate Model Selection for Task 05

- **Primary Candidate:** **`HistGradientBoostingRegressor`** — best CV `RMSE_log` (`0.3561 ± 0.0152`), best `R²_log` (`0.8229`), best `MAPE` (`27.41%`), fast inference & training.
- **Secondary Candidate (for Task 05 head-to-head comparison / tuning):** **`RandomForestRegressor`** — virtually tied on INR metrics (WAPE `28.98%`, MedAE `₹16.64L`, ±20% `50.20%`) and well-suited for prediction-interval estimation via tree variance.
- **Artifacts saved separately in:** `models/experiments/*.joblib` (fitted on `dev` set ONLY; **not** final deployment models).
