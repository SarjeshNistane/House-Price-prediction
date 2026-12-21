# EstateIQ — Task 02: Data Cleaning & Feature Engineering Report

**Pipeline Script:** [src/clean_data.py](src/clean_data.py)  
**Validation Suite:** [tests/test_cleaning_pipeline.py](tests/test_cleaning_pipeline.py)  
**Raw Input (read-only):** `data/raw/house_prices.csv` (187,531 rows, 21 columns)  
**Target Scope (v1 pooled model):** Bangalore, Pune, Mumbai, Nagpur  
**Target Variable:** Asking (listing) price in INR (`amount_inr` / `log1p_amount_inr`) — *not* verified transaction value.  
**Temporal Caveat:** No listing timestamps, scraping dates, or verified transaction dates exist in the raw data. The Kaggle upload date (`2023-08-02`) is **not** treated as the actual observation date. Estimates from this data cannot claim to reflect current 2026 market prices.

---

## 1. Row-Count Reconciliation (Raw → Cleaned → Training-Ready)

| Stage | Row Count | Notes |
|---|---:|---|
| Raw dataset (all 81 cities) | **187,531** | `data/raw/house_prices.csv` (untouched) |
| Excluded: outside v1 target scope (77 cities) | **158,702** | Preserved in raw file for future expansion |
| Raw rows in v1 target cities (4 cities) | **28,829** | Bangalore, Pune, Mumbai, Nagpur |
| **Step A — Exact duplicates removed (excl. `Index`)** | **22,322** | `duplicated(subset=all_cols_excl_Index, keep='first')` |
| **Cleaned dataset (`estateiq_cleaned.csv`)** | **6,507** | Deduplicated, standardized, flagged (no leakage cols) |
| **Step B — Additional quality exclusions** | **189** | `Call for Price` (182), missing area (9), invalid area (3), `Rent/Lease` (0) — overlapping |
| **Training-ready dataset (`estateiq_training_ready.csv`)** | **6,318** | Strictly eligible, leakage-free v1 modeling input |

> **Near-Duplicate Investigation:** Across the 6,507 cleaned records, **286 rows** share the same `(city, title_raw, area_sqft, amount_inr)` tuple (flagged via `is_near_dup_flag = 1`), and **64 rows** in `estateiq_training_ready.csv` collide on the reduced 22 modeling columns. None of these were blindly deleted because distinct units within the same society can legitimately have identical floor plans, configurations, and asking prices.

---

## 2. City-Wise Quality & Exclusion Breakdown

| City | Raw Rows | Duplicates Removed | Dup % | Cleaned Rows | Call for Price | Missing Area | Invalid Area | Rent/Lease | Total Add'l Excl. | Training-Ready | % of Raw | % of Cleaned | Median Asking Price | Median Area (sq.ft.) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Bangalore** | 24,030 | 21,035 | 87.54% | 2,995 | 67 | 4 | 3 | 0 | 71 | **2,924** | 12.17% | 97.63% | ₹85.7 Lac | 1,240.0 |
| **Pune** | 2,225 | 1 | 0.04% | 2,224 | 48 | 4 | 0 | 0 | 50 | **2,174** | 97.71% | 97.75% | ₹70.0 Lac | 853.0 |
| **Mumbai** | 1,860 | 929 | 49.95% | 931 | 23 | 0 | 0 | 0 | 23 | **908** | 48.82% | 97.53% | ₹2.10 Cr | 753.0 |
| **Nagpur** | 714 | 357 | 50.00% | 357 | 44 | 1 | 0 | 0 | 45 | **312** | 43.70% | 87.39% | ₹50.0 Lac | 955.0 |
| **Total (v1)** | **28,829** | **22,322** | **77.43%** | **6,507** | **182** | **9** | **3** | **0** | **189** | **6,318** | **21.92%** | **97.10%** | — | — |

*(Note: `thane`, `navi-mumbai`, `kalyan`, `palghar`, `badlapur`, `bhiwandi` are NOT merged into `Mumbai`.)*

---

## 3. Parsing & Feature Extraction Rates (on 6,507 cleaned rows)

| Field / Feature | Parse Success Rate | Notes |
|---|---:|---|
| `amount_inr` (`Amount(in rupees)`) | **97.20%** | 182 `"Call for Price"` rows excluded from training; 60 legitimate-looking luxury properties > ₹10 Cr **flagged (`is_extreme_price_flag`) and retained** (max ₹42 Cr in Mumbai). |
| `area_sqft` (`Carpet Area` / `Super Area`) | **99.86%** | Original value & unit preserved. Units observed in v1: `sqft`, `sqm`, `marla`. Explicit `area_type` flag (`carpet` vs `super`) preserved. 2 suspiciously small (`< 100 sq.ft.`) and 1 suspiciously large (`> 50,000 sq.ft.`) excluded from training-ready. |
| `bhk` (from `Title`) | **99.88%** | Studio mapped to `0.5`; `> 10 BHK` mapped to `11`. |
| `property_type` (from `Title`) | **100.00%** | Flat, Studio, Apartment, Builder Floor. |
| `floor_num` (from `Floor`) | **95.50%** | 6,212 / 6,214 non-null strings matched `X out of Y` (99.97%). Ground → `0`, Upper Basement → `-1`, Lower Basement → `-2`. |
| `parking_covered` / `parking_open` | Flagged | Trailing commas stripped. **41 records** contained impossible counts (`> 10`, e.g., `101 Covered`, `302 Covered`, `509 Covered,`) — set to `NaN` with `parking_invalid_flag = 1`. |
| `locality_candidate` (from `Title`) | **29.03%** | **EXCLUDED from `estateiq_training_ready.csv`.** Only extracted when `"for sale <locality>"` appears without `"in <Society>"`. Manual 20-row review showed 19/20 clean localities (95% precision when extracted; 1 minor trailing city repeat `Shewalewadi, Pune`), but **70.97% coverage gap** makes it unsuitable for v1 modeling. |

---

## 4. Leakage Prevention & Excluded Columns

Strictly **excluded** from `estateiq_training_ready.csv` (and leakage columns excluded from `estateiq_cleaned.csv` too):
- `Index` (synthetic row identifier)
- `Price (in rupees)` (**100% target leakage**: derived from `Amount / Super Area`)
- `Description` (**100% text leakage**: mentions price/currency terms)
- `Dimensions` (100% NULL)
- `Plot Area` (100% NULL)
- `Status` (constant value `Ready to Move`)
- `locality_candidate` (29.03% coverage — unvalidated for modeling)
- `society_raw` (100% NULL in Bangalore, 64.15% NULL in Nagpur)

---

## 5. Missing-Value Strategy (Deferred to Modeling Pipeline)

No global imputation was applied to `estateiq_training_ready.csv` to avoid data leakage across train/test splits:
- Categorical columns (`furnishing`, `transaction`, `facing`, `ownership`) use explicit `"Unknown"` for raw nulls.
- Numeric columns with missing values (`floor_num`, `total_floors`, `floor_ratio`, `bathroom_num`, `balcony_num`, `parking_covered`, `parking_open`, `bhk`) **must be imputed inside the training pipeline** (e.g., `SimpleImputer` / `HistGradientBoostingRegressor` native NaN handling fit on train fold only).
- Full column-wise missingness counts are recorded in [feature_extraction_report.csv](feature_extraction_report.csv).

---

## 6. Distinction Between Processed Datasets

- **`data/processed/estateiq_cleaned.csv` (6,507 rows × 36 cols):** All deduplicated target-4 records with audit/provenance columns (`area_original_value`, `area_original_unit`, `amount_parse_status`, `area_issue`, `is_extreme_price_flag`, `is_near_dup_flag`, `locality_candidate`, `society_raw`, `title_raw`, `eligibility_status`). Still excludes `Index`, `Price (in rupees)`, `Description`, `Dimensions`, `Plot Area`, `Status`.
- **`data/processed/estateiq_training_ready.csv` (6,318 rows × 22 cols):** Strictly eligible, leakage-free subset ready for EDA and pooled v1 model training (`amount_inr` & `log1p_amount_inr` targets + 20 candidate input features).
