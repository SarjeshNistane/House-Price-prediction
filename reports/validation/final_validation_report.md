# EstateIQ — Task 05: Final Evaluation, Tuning & Independent Validation Report

**Pipeline Script:** [src/evaluate_and_validate.py](../../src/evaluate_and_validate.py)  
**Locked Primary Model:** `models/final/estateiq_v1_model.joblib` (`HistGradientBoostingRegressor` / `HGB_02`, v`1.0.0`)  
**Metadata:** [models/final/model_metadata.json](../../models/final/model_metadata.json)  
**Regression Test Suite:** **28 / 28 PASSED** (`test_cleaning_pipeline.py`, `test_modeling_pipeline.py`, `test_validation_pipeline.py`)  
**Date:** 2026-12-21  

---

## 1. Task 04 Audit & Metric Verification

- **Split integrity verified:** `dev = 5,052` (80.0%), `test = 1,266` (20.0%), **0 leaked groups** between `dev`/`test` and across all 5 CV folds.
- **Terminology corrected:** Metric renamed from `"±20% Accuracy"` to **`Percentage within ±20% relative error`** (`pct_within_20pct_rel_err`). It is **not** a classification accuracy metric.
- **Mean-fold vs. Pooled OOF distinguished:** For untuned `HistGradientBoostingRegressor`, mean fold `RMSE_log` = `0.3561 ± 0.0152`, pooled OOF `RMSE_log` = `0.3563`.
- **Retransformation verified (`dev` only):** Direct `np.expm1(predicted_log_price)` outperformed training-fold Duan smearing on WAPE for both families (`HGB`: `28.99%` direct vs `29.34%` smearing; `RF`: `28.98%` direct vs `29.11%` smearing). `expm1(pred_log)` is reported accurately as the **conditional geometric-mean / median asking-price estimate**, not the arithmetic mean.
- **MAPE caveat:** MAPE inflates disproportionately on lower-priced properties (e.g., a ₹5L error on a ₹20L flat is 25%, whereas ₹5L on ₹2 Cr is 2.5%). We therefore emphasize **WAPE**, **MedAE**, **RMSE (log)**, and **% within ±20% relative error** alongside MAPE.

---

## 2. Hyperparameter Tuning (DEV Only — 5-Fold StratifiedGroupKFold)

12 `HistGradientBoostingRegressor` configs + 8 `RandomForestRegressor` configs evaluated on identical grouped `dev` folds (full table: [cv_comparison.csv](cv_comparison.csv)):

| Candidate | Best Config | Params | Pooled OOF RMSE (log) | Pooled OOF R² (log) | Pooled OOF WAPE (%) | % within ±20% rel. err. |
|---|---|---|---:|---:|---:|---:|
| **`HistGradientBoostingRegressor`** | **`HGB_02`** | `max_iter=500, lr=0.03, max_depth=8, max_leaf_nodes=31, min_samples_leaf=15, l2=1.0, loss=squared_error` | `0.3561` | `0.8231` | `28.71%` | `49.60%` |
| `RandomForestRegressor` | `RF_05` | `n_estimators=300, max_depth=None, min_samples_split=2, min_samples_leaf=2, max_features=0.5` | **`0.3560`** | **`0.8232`** | **`28.39%`** | **`50.55%`** |

### Paired Fold-Wise Comparison (`HGB_02` minus `RF_05`)
Full table: [paired_model_comparison.csv](paired_model_comparison.csv).
- Mean paired `RMSE_log` difference: **`+0.0001 ± 0.0067`**
- Mean paired `WAPE` difference: **`+0.34% ± 1.27%`**

**Verdict:** Both tuned candidates are **statistically tied** within fold-to-fold variance. Per predeclared criteria, **`HGB_02`** was **locked as the primary v1 model** *before* touching the independent test set due to faster inference, smaller serialized artifact, and native handling of missing numeric features, while `RF_05` is preserved as the strong secondary candidate.

---

## 3. Extreme-Prediction Audit (`40,000 sq.ft. Bangalore Studio`)

- **Location:** `DEV` partition, `cv_fold = 3`, `group_id = 2668`. Actual asking price: **₹16.00 Cr** (`log1p = 18.891`). Not present in `test` (`0` anomalies in `test`).
- **OOF predictions:**
  - `Ridge`: `log = 29.54` → **₹6,74,846.56 Cr** (*catastrophic exponential extrapolation!*)
  - `Tuned RF (RF_05)`: `log = 16.190` → **₹1.07 Cr** (immune to explosion, severe underprediction)
  - `Tuned HGB (HGB_02)`: `log = 17.083` → **₹2.62 Cr** (immune to explosion, severe underprediction)
- **Target range note:** `HGB_02` OOF predictions spanned `[14.125, 19.512]`, inside the `dev` target range `[13.528, 19.856]`, *though additive gradient boosting is not mathematically guaranteed to stay bounded on arbitrary unseen inputs.*
- **Extrapolation detection:** Implemented `detect_extrapolation()` flagging hard out-of-range (`< min` / `> max`) and 1% tail profiles (`< p01` / `> p99`) so future inference warns users rather than presenting unreliable estimates confidently.

---

## 4. Final Independent Test Evaluation (UNTOUCHED `n = 1,266`)

> *Evaluated once after locking `HGB_02`. Never used for tuning, selection, or calibration.*

### Overall Performance (`test_metrics.json`)
| Metric | Value | 95% Group-Bootstrap CI (`B=1,000`, `seed=42`) |
|---|---:|---:|
| **`RMSE` (log)** | **`0.3582`** | `[0.3359, 0.3850]` |
| **`R²` (log)** | **`0.8230`** | — |
| **`MAE` (INR)** | **₹41.67 Lac** | — |
| **`MedianAE` (INR)** | **₹17.36 Lac** | — |
| **`WAPE` (%)** | **`27.46%`** | `[25.74%, 29.46%]` |
| **`Percentage within ±20% relative error`** | **`50.16%`** | — |

Cumulative test error thresholds ([prediction_error_summary.csv](prediction_error_summary.csv)): ±5% (`12.64%`), ±10% (`26.15%`), ±15% (`38.07%`), ±20% (`50.16%`), ±25% (`58.69%`), ±30% (`66.03%`), ±50% (`86.26%`).

### City-Wise Independent Test Performance ([city_wise_test_metrics.csv](city_wise_test_metrics.csv))

| City | n (`test`) | R² (log) | RMSE (log) | MAE (INR) | MedAE (INR) | WAPE (%) | 95% CI (WAPE) | % within ±20% rel. err. |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Pune** | 432 | **0.8259** | **0.3097** | ₹24.66L | ₹13.12L | **24.60%** | `[22.19%, 26.96%]` | 50.69% |
| **Bangalore** | 588 | 0.7689 | 0.3588 | ₹39.54L | ₹17.77L | 28.07% | `[25.39%, 30.93%]` | **51.70%** |
| **Mumbai** | 183 | 0.7551 | **0.4522** | ₹97.64L | ₹52.24L | 28.50% | `[24.38%, 33.04%]` | **45.36%** |
| **Nagpur** | **63** | **`0.1757`** | 0.3548 | ₹15.59L | ₹11.38L | **30.17%** | **`[22.72%, 38.62%]`** | 46.03% |

![City-Wise Test WAPE with 95% CI](plots/03_city_wise_test_wape_ci.png)

> [!WARNING]
> **Nagpur Reliability Caveat:** Nagpur (`test n = 63`) shows **R² = `0.1757`** and a **15.9 percentage-point wide WAPE 95% CI (`[22.72%, 38.62%]`)**. Unobserved micro-locality drives most within-city variance. **Equal reliability MUST NOT be claimed across all four cities.**

---

## 5. Residual Analysis ([residual_analysis.csv](residual_analysis.csv))

Plots: ![Actual vs Predicted](plots/01_test_actual_vs_predicted.png) | ![Residuals by City](plots/02_test_residuals_by_city.png)

- **Price-segment bias (classic regression-to-the-mean):**
  - `<= ₹50L` (`n=273`): mean log residual **`-0.2074`** (systematic **overprediction**; WAPE `37.09%`, `37.00%` within ±20%).
  - `₹50L – ₹1Cr` (`n=499`): mean log residual **`-0.0226`** (nearly unbiased sweet spot; WAPE **`22.90%`**, **`59.92%`** within ±20%).
  - `₹1Cr – ₹2.5Cr` (`n=312`): mean log residual `+0.1029` (slight underprediction; WAPE `26.99%`).
  - `₹2.5Cr – ₹5Cr` (`n=120`): mean log residual `+0.0981` (slight underprediction; WAPE `27.95%`).
  - **`> ₹5Cr` (`n=62`)**: mean log residual **`+0.2314`** (systematic **underprediction** of luxury homes; MedAE ₹2.00 Cr, `35.48%` within ±20%).
- **Area-type calibration:** Balanced across both types — `carpet` (`n=687`, mean resid `-0.0196`, WAPE `26.35%`) vs. `super` (`n=579`, mean resid `+0.0066`, WAPE `29.11%`).
