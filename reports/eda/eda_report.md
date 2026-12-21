# EstateIQ — Task 03: Exploratory Data Analysis Report

**Dataset:** `data/processed/estateiq_training_ready.csv` (6,318 eligible rows × 22 cols)  
**Audit Companion:** `data/processed/estateiq_cleaned.csv` (6,507 unique rows × 36 cols)  
**Script:** [src/run_eda.py](../../src/run_eda.py) | **Notebook:** [02_exploratory_data_analysis.ipynb](../../notebooks/02_exploratory_data_analysis.ipynb)  
**Date:** 2026-12-21  
**Scope:** Strictly EDA and statistical understanding. **No regression models trained.**

---

## 1. Phase 1 — Dataset Verification & Reconciliation

| Check | Result | Reconciled with Task 02? |
|---|---:|---|
| Eligible training rows | **6,318** | Exact match |
| Columns (`2` targets + `20` features) | **22** (`15` numeric, `7` categorical) | Exact match |
| City counts | Bangalore `2,924` (46.3%), Pune `2,174` (34.4%), Mumbai `908` (14.4%), Nagpur `312` (4.9%) | Exact match |
| Target nulls (`amount_inr`, `log1p_amount_inr`) | `0` / `0` | Exact match |
| Projected collisions on 22 model cols | `64` rows (preserved, not deleted) | Exact match |
| Near-duplicate flagged eligible rows | `284` rows (`is_near_dup_flag = 1`) | Exact match |
| Extreme asking price (`> ₹10 Cr`) | `60` rows (Mumbai `46`, Bangalore `10`, Pune `4`, Nagpur `0`) | Exact match |
| `parking_invalid_flag == 1` | `37` rows (0.59%) | Exact match |

---

## 2. Phase 2 — Target Variable Analysis

Full quantile statistics: [target_distribution.csv](target_distribution.csv).  
Plot: ![Target Distribution](plots/01_target_distribution.png)

| Metric | `amount_inr` (Raw) | `log1p_amount_inr` (Log) |
|---|---:|---:|
| Mean | ₹1,49,83,680 (~₹1.50 Cr) | `16.0857` |
| Median | ₹85,00,000 (₹85.0 Lac) | `15.9556` |
| Std Dev | ₹2,22,99,570 (~₹2.23 Cr) | `0.8478` |
| Min – Max | ₹7.5 Lac – ₹42.0 Cr | `13.5278` – `19.8558` |
| **Skewness** | **`+7.4595`** (severely right-skewed) | **`+0.6502`** (nearly symmetric) |
| **Excess Kurtosis** | **`+91.0662`** (extreme heavy tail) | **`+0.6461`** (well-behaved) |

**Conclusion:** `log1p_amount_inr` provides a vastly better-behaved, nearly symmetric target distribution for regression modeling while retaining legitimate luxury Mumbai properties without deleting them.

---

## 3. Phase 3 — City-Wise Analysis

Full table: [city_analysis.csv](city_analysis.csv).  
Plot: ![City Price Comparison](plots/02_city_price_comparison.png)

| City | n | Share % | Median Asking Price | Median Area (sq.ft.) | Median EDA ₹/sq.ft.* | Carpet % | Super % | > ₹10 Cr Count |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Bangalore** | 2,924 | 46.28% | ₹85.7 Lac | 1,240.0 | ₹7,000 | 42.85% | 57.15% | 10 |
| **Pune** | 2,174 | 34.41% | ₹70.0 Lac | 853.0 | ₹8,042 | 62.51% | 37.49% | 4 |
| **Mumbai** | 908 | 14.37% | ₹2.10 Cr | 753.0 | ₹27,118 | 79.30% | 20.70% | 46 |
| **Nagpur** | 312 | 4.94% | ₹50.0 Lac | 955.0 | ₹5,183 | 52.56% | 47.44% | 0 |

*\*EDA-only `amount_inr / area_sqft`; strictly excluded from model features.*

**Sample-Size Warning:** Bangalore and Pune represent **80.7%** of the training data. **Mumbai (14.4%, n=908)** has the widest price dispersion and 76.7% of all > ₹10 Cr listings. **Nagpur (4.9%, n=312)** is severely underrepresented. Equal prediction reliability **cannot** be implied across all four cities.

---

## 4. Phase 4 — Area & Area-Type Analysis

Plots: ![Area vs Price](plots/03_area_vs_price.png) | ![Area Type Comparison](plots/04_area_type_comparison.png)

| City | Area Type | n | Median Area (sq.ft.) | Median Asking Price | Median EDA ₹/sq.ft. | Carpet Premium |
|---|---|---:|---:|---:|---:|---:|
| **Bangalore** | `carpet` | 1,253 | 1,150.0 | ₹94.0 Lac | ₹9,081 | **+44.4%** |
| **Bangalore** | `super` | 1,671 | 1,297.0 | ₹81.0 Lac | ₹6,287 | — |
| **Pune** | `carpet` | 1,359 | 831.0 | ₹80.0 Lac | ₹9,345 | **+43.3%** |
| **Pune** | `super` | 815 | 926.0 | ₹59.0 Lac | ₹6,522 | — |
| **Mumbai** | `carpet` | 720 | 750.0 | ₹2.25 Cr | ₹28,700 | **+40.9%** |
| **Mumbai** | `super` | 188 | 843.5 | ₹1.80 Cr | ₹20,369 | — |
| **Nagpur** | `carpet` | 164 | 900.0 | ₹50.0 Lac | ₹5,667 | **+24.7%** |
| **Nagpur** | `super` | 148 | 1,085.5 | ₹49.7 Lac | ₹4,546 | — |

**Conclusion:** `carpet` and `super` area are **NOT interchangeable** — carpet-area listings carry a consistent **+25% to +44%** higher median price/sq.ft. across every single city.

---

## 5. Phase 5 — Property Characteristics (Associations, Not Causation)

Plots: ![Property Characteristics](plots/05_property_characteristics.png) | ![Floor & Parking](plots/06_floor_and_parking.png)

- **Furnishing:** Median asking price rises modestly from `Unfurnished` (₹83.0 Lac, n=3,184) → `Semi-Furnished` (₹87.0 Lac, n=2,194) → `Furnished` (₹89.7 Lac, n=685); `Unknown` (₹75.0 Lac, n=255).
- **Transaction:** `New Property` (₹90.0 Lac, n=1,458) trends higher than `Resale` (₹85.0 Lac, n=4,842). `Other` (n=11) and `Unknown` (n=7) are tiny.
- **Property Type:** Heavily dominated by `Flat` (n=6,292, **99.59%**). `Studio` (n=21, median ₹20.0 Lac) and `Apartment` (n=5, median ₹1.50 Cr) are very rare.
- **Ownership:** `Freehold` (₹1.00 Cr, n=2,969), `Co-operative Society` (₹1.03 Cr, n=627), `Leasehold` (₹1.28 Cr, n=80), `Power Of Attorney` (₹63.5 Lac, n=26), `Unknown` (₹70.9 Lac, n=2,616 — *likely confounded with Bangalore missingness*).
- **Facing:** Listings with reported facing consistently have higher median prices (₹97.6 Lac – ₹1.60 Cr) than `Unknown` (₹72.0 Lac, n=2,690), likely reflecting better-documented / premium listings rather than compass orientation itself.

---

## 6. Phase 6 — Missingness & Outlier Investigation

Full table: [missingness_analysis.csv](missingness_analysis.csv).  
Plot: ![Missingness Heatmap](plots/08_missingness_heatmap.png)

- **Very High Missingness:** `parking_open` (**96.20%** missing overall; 99.15% in Bangalore!), `parking_covered` (**60.95%** missing), `balcony_num` (**40.60%** missing; 57.16% in Mumbai).
- **Low Missingness:** `floor_ratio` (5.18%), `total_floors` (4.50%), `floor_num` (4.46%), `bathroom_num` (0.38%), `bhk` (0.08%).
- **Outliers Flagged for Review (NOT blindly deleted):**
  - `60` properties > ₹10 Cr (predominantly legitimate luxury Mumbai residences, e.g., Malabar Hill / Bandra West / BKC / Juhu).
  - Suspicious area/BHK mismatch: 1 Bangalore row shows `bhk = 0.5 (Studio)` with `area_sqft = 40,000` and `amount_inr = ₹16 Cr` — likely a mis-typed BHK or plot/commercial entry. Recommend verifying in Task 04 sensitivity check.
  - `37` rows have `parking_invalid_flag = 1` (median ₹60.0 Lac vs ₹85.0 Lac for flag=0; too small a group to generalize).

---

## 7. Phase 7 — Feature Relationships & Collinearity

Full summary: [feature_summary.csv](feature_summary.csv).  
Plot: ![Correlation Heatmap](plots/07_correlation_heatmap.png)

**Top Spearman Rank Correlations with `log1p_amount_inr`:**
1. `bathroom_num`: **`+0.675`**
2. `bhk`: **`+0.644`**
3. `area_sqft`: **`+0.615`**
4. `parking_covered`: **`+0.542`**
5. `total_floors`: **`+0.443`**
6. `floor_num`: **`+0.322`**
7. `balcony_num`: **`+0.263`**
8. `parking_open`: **`+0.225`**
9. `overlooking_park`: **`+0.219`** | `overlooking_pool`: **`+0.201`** | `overlooking_main_road`: **`+0.128`**
10. `floor_ratio`: **`-0.010`** (near-zero monotonic association)
11. `parking_invalid_flag`: **`-0.043`** (noise artifact)

**High-Collinearity Cluster (`|r_s| ≥ 0.70`):**
- `bhk ↔ bathroom_num`: `r_s = 0.864`
- `area_sqft ↔ bhk`: `r_s = 0.821`
- `area_sqft ↔ bathroom_num`: `r_s = 0.773`

---

## 8. Phase 9 — Location & Validation Limitations

Because the dataset contains **no reliable locality field, no geographic coordinates, and no listing/transaction dates**:
- EstateIQ v1 **CANNOT** perform unseen-locality validation, geographic distance analysis, current 2026 market-price estimation, or temporal market forecasting.
- **Recommended Validation Strategy for Task 04:**
  - Use **Stratified Group K-Fold (or GroupShuffleSplit)** grouped by `near_dup_group` `(city, title_raw, area_sqft, amount_inr)` so the 284 near-duplicate flagged rows never leak between train and validation/test folds.
  - Report **overall metrics AND per-city metrics separately** (Bangalore, Pune, Mumbai, Nagpur) on both `log1p_amount_inr` (RMSE, R²) and back-transformed INR (MAE, Median Absolute Error, MAPE, % within ±20%).
