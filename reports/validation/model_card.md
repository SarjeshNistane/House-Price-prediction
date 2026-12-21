# EstateIQ v1 — Model Card

**Model Name:** `EstateIQ Pooled Multi-City Regressor` (`HistGradientBoostingRegressor`, config `HGB_02`)  
**Version:** `1.0.0`  
**Artifact:** `models/final/estateiq_v1_model.joblib`  
**Metadata:** `models/final/model_metadata.json`  
**Date Locked:** 2026-12-21  

---

## 1. Architecture & Hyperparameters
- **Pipeline:** Scikit-learn `Pipeline` (`ColumnTransformer` preprocessing + `HistGradientBoostingRegressor`).
- **Numeric preprocessing:** `SimpleImputer(strategy="median", add_indicator=True)`.
- **Categorical preprocessing:** `SimpleImputer(strategy="constant", fill_value="Unknown")` + `OneHotEncoder(handle_unknown="ignore")`.
- **Hyperparameters:** `max_iter=500`, `learning_rate=0.03`, `max_depth=8`, `max_leaf_nodes=31`, `min_samples_leaf=15`, `l2_regularization=1.0`, `loss="squared_error"`, `random_state=42`.

## 2. Training Data & Feature Schema
- **Source:** `juhibhojani/house-price` (Kaggle ID `3583769`, MagicBricks scraped listings, CDLA-Sharing-1.0).
- **Development set:** **5,052** eligible deduplicated residential flats (`Bangalore`: 2,336, `Pune`: 1,742, `Mumbai`: 725, `Nagpur`: 249).
- **Held-out independent test set:** **1,266** listings (group-isolated, never used in tuning/selection).
- **16 Input Features:**
  - *Numeric (7):* `area_sqft`, `bhk`, `bathroom_num`, `balcony_num`, `floor_num`, `total_floors`, `parking_covered`
  - *Binary (3):* `overlooking_park`, `overlooking_pool`, `overlooking_main_road`
  - *Categorical (6):* `city`, `area_type`, `furnishing`, `transaction`, `facing`, `ownership`
- **Target Transformation:** Trained on `log1p(amount_inr)`; INR output via direct `np.expm1(predicted_log_price)` (**conditional geometric-mean / median asking-price estimate**, not arithmetic mean).

## 3. Evaluation Methodology & Headline Test Performance
- **Validation:** 5-fold `StratifiedGroupKFold` on `dev` + single final evaluation on untouched `test` (`n = 1,266`), with Union-Find near-duplicate grouping (`0` leaked groups) and 1,000-replicate group bootstrap CIs.
- **Overall Independent Test (`n = 1,266`):**
  - `RMSE (log)`: **`0.3582`** (`95% CI: [0.3359, 0.3850]`)
  - `R² (log)`: **`0.8230`**
  - `MAE`: **₹41.67 Lac** | `MedianAE`: **₹17.36 Lac**
  - `WAPE`: **`27.46%`** (`95% CI: [25.74%, 29.46%]`)
  - `Percentage within ±20% relative error`: **`50.16%`**

## 4. Intended Use & Out-of-Scope Uses
- **Intended use:** Educational, analytical, and prototype residential **asking-price estimation** for flats/apartments in Bangalore, Pune, Mumbai, and Nagpur — **always accompanied by prediction intervals / uncertainty warnings** (Task 06).
- **Out-of-scope:** Binding bank/mortgage appraisals, real-estate legal valuations, investment guarantees, villas/plots/commercial properties, or cities outside the 4 v1 cities.

## 5. Known Limitations (Critical Disclosures)
1. **Asking Price ≠ Transaction Price:** Model predicts online **listing asking prices**, not verified registered sale/stamp-duty values.
2. **Dataset Freshness:** No listing timestamps or transaction dates exist in the raw data. Kaggle upload date is `2023-08-02` (not the actual listing observation date). **Estimates do NOT reflect current 2026 market prices.**
3. **No Micro-Locality / Coordinates:** Without locality, PIN code, or lat/lon, intra-city neighborhood premiums (e.g., South Mumbai vs. outer suburbs) cannot be captured directly.
4. **Unequal City Reliability:**
   - **Pune (`n=432`):** R² `0.8259`, WAPE `24.60%` (strongest).
   - **Bangalore (`n=588`):** R² `0.7689`, WAPE `28.07%` (good).
   - **Mumbai (`n=183`):** R² `0.7551`, RMSE_log `0.4522`, WAPE `28.50%` (high dispersion).
   - **Nagpur (`n=63`):** **R² `0.1757`**, WAPE `30.17%` CI `[22.72%, 38.62%]` (**low reliability — must show strong disclaimer**).
5. **Tail Bias:** Overpredicts low-priced flats (`<= ₹50L`, mean log resid `-0.2074`) and underpredicts luxury properties (`> ₹5Cr`, mean log resid `+0.2314`).
6. **Extrapolation Risk:** Out-of-range inputs trigger warnings via `detect_extrapolation()`.
