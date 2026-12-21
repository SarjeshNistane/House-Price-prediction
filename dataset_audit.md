# EstateIQ — Task 01: Dataset Research & Audit Report

**Project:** EstateIQ – Indian House Price Prediction  
**Target Cities:** Bangalore, Mumbai, Pune, Nagpur  
**Candidate Dataset:** [`juhibhojani/house-price`](https://www.kaggle.com/datasets/juhibhojani/house-price)  
**Audit Date:** 2026-12-21  
**Status:** Audit reconciled & approved (Option 1: `juhibhojani/house-price` pooled v1 for 4 cities)

> [!IMPORTANT]
> **Pre-Implementation Corrections (Reconciled before Task 02):**
> 1. **Freshness & Timestamps:** The Kaggle dataset upload date (`2023-08-02T16:51:21Z`, v1) is **NOT** the actual property-listing observation date. No listing timestamps, scraping timestamps, or verified transaction dates exist anywhere in the raw file.
> 2. **Target Meaning:** `Amount(in rupees)` represents the **total property asking (listing) price in INR**, *not* a verified registered transaction value. Predictions from this dataset will represent historical asking prices, not current 2026 market values.
> 3. **Exact Reconciliation (Duplicates vs. Quality Exclusions):** All 4 target-city counts below cleanly separate exact duplicate removal (excluding `Index`) from additional quality/eligibility exclusions (`Call for Price`, missing area, or invalid area).

---

## Executive Summary

**Do NOT take the headline figure of 187,531 rows at face value.** Direct inspection of `data/raw/house_prices.csv` reveals severe structural duplication and uneven city coverage:

- **119,339 of 187,531 rows (63.64%) are exact duplicates** (excluding the synthetic `Index` column). Only **68,192 unique listings** exist nationwide.
- **Nagpur has only 312 usable deduplicated records** (out of 714 raw rows; 50.00% duplicated) — **insufficient for reliable standalone ML modeling** with high-cardinality locality/society features.
- **Mumbai has only 908 usable deduplicated records** (out of 1,860 raw rows; 49.95% duplicated) — severely undersampled for a city of Mumbai's price heterogeneity (though adjacent MMR cities `thane`, `navi-mumbai`, etc. exist separately).
- **Bangalore has 2,924 usable deduplicated records** (down from 24,030 raw rows — **87.54% duplicated**!), and its `Society` column is **100.00% NULL**.
- **Pune is the cleanest of the four target cities**: 2,225 raw rows, only 1 duplicate (0.04%), **2,174 usable deduplicated records (97.71%)**.
- **`Price (in rupees)` is confirmed 100% target leakage** if predicting total listing price (`Amount(in rupees) / Super Area (sqft)` matches `Price (in rupees)` within 2% for **100.00%** of rows where Super Area is present).
- **Two columns are 100% empty** (`Dimensions`, `Plot Area`) and **one column is constant** (`Status` = `Ready to Move` for all 186,916 non-null rows).
- **No listing or transaction dates exist:** Kaggle upload date is `2023-08-02` (v1), which must **not** be treated as the actual listing observation date. No model trained on this dataset can claim to estimate current 2026 market prices.

---

## 1. Required 18-Point Investigation

| # | Check | Verified Finding |
|---|---|---|
| 1 | **Download & accessibility** | Downloaded cleanly via Kaggle API (`GET /api/v1/datasets/download/juhibhojani/house-price`, HTTP 200). Zip: 6,926,090 bytes. Extracted CSV: `data/raw/house_prices.csv` (106,149,815 bytes / ~101.2 MB). Raw data preserved untouched in `data/raw/`. |
| 2 | **Original source & licensing** | Kaggle ID `3583769`, Creator: Juhi Bhojani, Last updated: **2023-08-02T16:51:21Z** (v1). Source scraper: `https://github.com/Juhibhojani/Web-Scraping` (MagicBricks listings). License: **CDLA-Sharing-1.0** (Community Data License Agreement – Sharing v1.0). *Note: underlying MagicBricks listings remain subject to third-party portal terms of service.* |
| 3 | **Total records** | **187,531** raw rows (**68,192** unique rows excluding `Index`). |
| 4 | **Total columns** | **21** columns (see [data_dictionary.md](data_dictionary.md) and [dataset_quality_report.csv](dataset_quality_report.csv)). |
| 5 | **Actual city coverage** | **81 unique slugged city names** in `location` (0% null). All 4 target cities are present (`bangalore`, `pune`, `mumbai`, `nagpur`). No alternate spelling for Bangalore (`bengaluru` absent). Adjacent MMR locations (`thane`, `navi-mumbai`, `kalyan`, `palghar`, `badlapur`, `bhiwandi`) are stored as separate cities. Full breakdown in [city_coverage_report.csv](city_coverage_report.csv). |
| 6 | **Record distribution across cities** | Heavily skewed toward North/Metro cities: `new-delhi` (27,599), `bangalore` (24,030 raw / 2,995 dedup), `kolkata` (22,380), `gurgaon` (20,070), `ahmedabad` (12,750), `hyderabad` (12,300), `chennai` (10,500), `jaipur` (8,490). Many Tier-2/3 cities have only 30–180 rows. |
| 7 | **Locality distribution** | **No explicit `locality` column exists.** `location` contains only city names. Locality/neighborhood names and project names are embedded inside free-text `Title` and `Description` columns (e.g., `"2 BHK Ready to Occupy Flat for sale in Sunrise by Kalpataru Kolshet Road"`). `Society` exists for some cities but is 58.49% missing overall and **100.00% missing in Bangalore**. |
| 8 | **Price column & meaning** | Two price columns exist: `Amount(in rupees)` is the **total asking/listing price** formatted as text (`"42 Lac"`, `"1.40 Cr"`, `"Call for Price"`). `Price (in rupees)` is actually the **price per square foot** (INR/sq.ft.), NOT the total price — mislabeled column name! |
| 9 | **Price units & currency consistency** | Currency is exclusively INR. In `Amount(in rupees)`: `Lac` (112,568 rows, ×10⁵), `Cr` (65,279 rows, ×10⁷), and **`Call for Price` (9,684 rows, 5.16% unparseable)**. Total valid parsed amounts: **177,847 (94.84%)**. |
| 10 | **Area columns & measurement types** | `Carpet Area` (56.98% non-null) and `Super Area` (42.58% non-null) are **100% mutually exclusive** (0 rows have both!). Mixed units appear in both: `sqft` (dominant), `sqyrd`, `sqm`, plus rare regional units (`marla`, `acre`, `kanal`, `ground`, `bigha`, `cent`, `hectare`, `aankadam`). `Plot Area` is **100.00% NULL**. |
| 11 | **Missing values** | Completely empty (100%): `Dimensions`, `Plot Area`. Very high (>30%): `Society` (58.49%), `Super Area` (57.42%), `Car Parking` (55.11%), `overlooking` (43.43%), `Carpet Area` (43.02%), `facing` (37.45%), `Ownership` (34.94%). Moderate: `Balcony` (26.09%), `Price (in rupees)` (9.42%). Low (<5%): `Floor` (3.77%), `Description` (1.61%), `Furnishing` (1.54%), `Bathroom` (0.44%), `Status` (0.33%), `Transaction` (0.04%). Note: `Amount(in rupees)` shows 0% raw null but hides **5.16% `"Call for Price"`**. |
| 12 | **Duplicate records** | Exact full-row duplicates: **0** (because `Index` is unique 0..187,530). **Duplicates excluding `Index`: 119,339 (63.64%).** Duplicates on core fields (`Title`, `Amount`, `Price`, `location`, `Carpet Area`, `Super Area`, `Society`, `Floor`): **121,009 (64.53%)**. |
| 13 | **Invalid prices & areas** | `Amount(in rupees)`: 9,684 `"Call for Price"` rows; 0 values ≤ 0; 4 extreme outliers > ₹100 Cr (max **₹1,400.30 Cr** in Vadodara — clear data-entry error!). `Price (in rupees)`: **11 zero values**, max **₹67,00,000/sq.ft.**. `Carpet Area`: **1,726 rows < 100 sq.ft.** (e.g., 63–91 sq.ft. for 1–2 BHK flats — likely unit/entry errors), 19 rows > 50,000 sq.ft. `Super Area`: 44 rows < 100 sq.ft., 8 rows > 50,000 sq.ft. `Car Parking` contains corrupted counts like `"34 Covered"` (573 rows) and `"10 Open"` (846 rows). `Transaction` contains **2 `Rent/Lease` rows** mixed into a sale dataset. |
| 14 | **Property types** | Dominated almost entirely by apartments/flats. Extracted from `Title`: **Flat (186,610 / 99.51%)**, Studio (890 / 0.47%), Apartment (29), Builder Floor (2). No villas, independent houses, or residential plots represented. BHK extracted from `Title`: 3 BHK (80,848), 2 BHK (75,508), 4 BHK (16,600), 1 BHK (12,284), 5 BHK (1,183), Studio (890), 6–10 BHK (187). |
| 15 | **Date coverage** | **No listing timestamps, scraping dates, or verified transaction dates exist.** `Status` has only one unique value (`Ready to Move`), with zero possession years or dates. Kaggle upload date is `2023-08-02` (v1), which cannot be treated as the actual observation date of individual listings. |
| 16 | **Geographical coordinates** | **None.** Zero latitude, longitude, geohash, or PIN/postal code columns exist. |
| 17 | **Potential target leakage** | **Critical leakage in `Price (in rupees)`**: for all 76,231 rows with valid `Super Area`, `(Amount / Super Area) / Price (in rupees)` has **median = 1.0000** and **100.00% within ±2%**. For `Carpet Area` rows (n=93,624), the median ratio is **1.2000** (consistent with ~20% super-to-carpet loading). **Severe leakage in `Description`**: in a 10,000-row sample, **100.00%** of descriptions contain price/currency tokens (`rs`, `inr`, `rupees`, `lac`, `lakh`, `crore`, `cr`, `₹`). Both `Price (in rupees)` and raw `Description` must NOT be passed into models predicting total price. |
| 18 | **Data limitations** | (1) Asking/listing prices, not verified registered transaction prices. (2) No listing timestamps or transaction dates (Kaggle upload date `2023-08-02` is not the observation date). (3) Massive scraping pagination duplication (63.64%). (4) Missing locality column and missing lat/lon. (5) Flats only (no villas/houses/plots). (6) Mutual exclusivity of Carpet vs Super Area forces area-type normalization. (7) Under-representation of Nagpur and Mumbai. (8) Third-party scraping provenance limits commercial redistribution. |

---

## 2. City-Specific Audit: Target 4 Cities

| Metric | Bangalore | Mumbai | Pune | Nagpur |
|---|---:|---:|---:|---:|
| **Raw records** | 24,030 | 1,860 | 2,225 | 714 |
| **Share of raw dataset** | 12.81% | 0.99% | 1.19% | 0.38% |
| **Step A — Exact duplicates removed (excl. `Index`)** | 21,035 (87.54%) | 929 (49.95%) | 1 (0.04%) | 357 (50.00%) |
| **Unique rows after deduplication (`estateiq_cleaned.csv`)** | **2,995** | **931** | **2,224** | **357** |
| **Step B — Unparseable `Amount` (`Call for Price`)** | 67 | 23 | 48 | 44 |
| **Step B — Missing area (neither Carpet nor Super)** | 4 | 0 | 4 | 1 |
| **Step B — Invalid area (`< 100` or `> 50,000` sq.ft.)** | 3 | 0 | 0 | 0 |
| **Step B — `Rent/Lease` rows** | 0 | 0 | 0 | 0 |
| **Total additional quality exclusions (dedup, overlapping)** | 71 | 23 | 50 | 45 |
| **Missing `Amount` (raw null)** | 0.00% | 0.00% | 0.00% | 0.00% |
| **Unparseable `Amount` (`Call for Price`, raw %)** | 3.20% | 2.47% | 2.16% | 12.32% |
| **Missing `Price (in rupees)`** | 3.59% | 9.03% | 6.83% | 17.37% |
| **Missing `Carpet Area`** | 68.38% | 20.91% | 37.80% | 49.30% |
| **Missing `Super Area`** | 34.56% | 79.09% | 62.38% | 50.98% |
| **Missing `Society`** | **100.00%** | 29.62% | 23.96% | 64.15% |
| **Missing `Bathroom`** | 0.07% | 0.54% | 0.13% | 0.56% |
| **Missing `Balcony`** | 43.58% | 57.10% | 29.75% | 27.17% |
| **Missing `Furnishing`** | 3.78% | 1.51% | 1.57% | 2.24% |
| **Missing `Floor`** | 3.77% | 5.91% | 0.99% | 3.36% |
| **Missing `Car Parking`** | 65.80% | 43.82% | 55.87% | 70.31% |
| **Missing `Ownership`** | 52.96% | 24.78% | 36.58% | 44.26% |
| **Unique `Society` values** | 0 | 468 | 1,077 | 95 |
| **Eligible Training-Ready Rows (`estateiq_training_ready.csv`)** | **2,924** (12.17% of raw / 97.63% of unique) | **908** (48.82% of raw / 97.53% of unique) | **2,174** (97.71% of raw / 97.75% of unique) | **312** (43.70% of raw / 87.39% of unique) |
| **Median Amount (INR)** | ₹85.0 Lac | ₹2.10 Cr | ₹70.0 Lac | ₹50.0 Lac |
| **Median Price / sq.ft. (INR)** | ₹6,607 | ₹20,909 | ₹6,928 | ₹4,503 |
| **Price / sq.ft. P05–P95** | ₹3,806 – ₹14,994 | ₹7,554 – ₹48,371 | ₹3,814 – ₹13,412 | ₹2,625 – ₹7,948 |
| **Standalone ML Viability** | **Moderate–Good** | **Weak (undersampled)** | **Good** | **Insufficient** |

### Note on Mumbai Metropolitan Region (MMR) Sub-Cities
In this dataset, MMR is split across separate city slugs. Even **without merging**, it is important to note their deduplicated counts for future consideration:
- `thane`: 1,933 raw → **972** deduplicated (49.7% dup)
- `navi-mumbai`: 718 raw → **359** deduplicated (50.0% dup)
- `kalyan`: 600 raw → **600** deduplicated
- `palghar`: 510 raw → **510** deduplicated
- `badlapur`: 390 raw → **390** deduplicated
- `bhiwandi`: 90 raw → **90** deduplicated

*(Do NOT blindly merge these into `mumbai` — Thane/Palghar/Badlapur have vastly lower ₹/sq.ft. distributions than Mumbai city proper.)*

---

## 3. Alternative Dataset Comparison (Not Merged)

| Dataset | Source / Methodology | Approx. Size | City Coverage | Schema Highlights | License | Assessment |
|---|---|---:|---|---|---|---|
| **`juhibhojani/house-price`** *(audited)* | Scraped MagicBricks (Aug 2023) | 187,531 raw / **68,192 unique** | 81 Indian cities incl. all 4 target cities | `Amount`, `Price/sqft`, `Carpet/Super Area`, `Floor`, `Furnishing`, `facing`, `overlooking`, `Society`, `Ownership`, `Car Parking` | CDLA-Sharing-1.0 (portal ToS caveat) | **Best single real-world multi-city baseline** with rich structural features, despite duplication & small Nagpur count. |
| **`amitabhajoy/bengaluru-house-price-data`** | Historical Bengaluru portal listings | 13,320 rows, 9 cols | **Bangalore only** | Explicit `location` (locality), `area_type`, `availability`, `size`, `society`, `total_sqft`, `bath`, `balcony`, `price` (Lakhs) | Unknown / community shared | Excellent **Bangalore-only** supplement with 13k rows and explicit locality column; cannot cover Mumbai/Pune/Nagpur. |
| **Indian Real Estate — 99acres.com** (Anshul Raj Verma) | Scraped 99acres hidden APIs | Multi-file (~10k+ per major metro) | Major metros incl. Mumbai, Bengaluru, Gurgaon, Hyderabad, Kolkata, etc. | Built-up/carpet area, price, bedrooms, bathrooms, property age, amenities, locality | Custom / Unknown (scraped) | Strong candidate for **Mumbai/Bangalore** augmentation if verified, but lacks standardized Nagpur coverage and clear license. |
| **NHB RESIDEX (Carpet Area Prices)** | Official govt. bank/HFC loan valuations (Ministry of Finance) | Aggregate quarterly indices | **50 cities incl. Mumbai, Pune, Bengaluru, Nagpur** | City-level quarterly ₹/sq.ft. by area bracket (≤60, 60–110, >110 sqm) | Official public data (NHB) | **Not listing-level ML data**, but ideal as a **2023→2026 inflation/benchmark index** to calibrate or validate stale 2023 asking prices! |
| **Kaggle "India House Price Prediction" (~12k–250k synthetic)** | Synthetic / generated tabular datasets | 12k–250k rows | Claims pan-India incl. Nagpur | Clean `City`, `Locality_Tier`, `Super_Area_sqft`, `Price_INR`, no nulls | CC0 / MIT | **Rejected as primary source.** Synthetic distributions do not reflect real micro-market pricing and violate EstateIQ's real-data integrity goal. |

---

## 4. Key Recommendations

1. **Recommended Primary Dataset:** `juhibhojani/house-price` (after strict deduplication to **68,192 unique rows** and rigorous outlier/unit cleaning), because it is the **only verified real-world, multi-city, listing-level dataset** covering all 4 target cities under a single consistent schema.
2. **Recommended Target Variable:** **`log1p(amount_inr)`** (modeling total asking price in INR on a log scale, then exponentiating predictions back to INR for reporting RMSE/MAE/MAPE). Predicting total price directly avoids dividing by inconsistent area definitions (`Carpet` vs `Super`).
3. **Critical Columns to DROP (Leakage / Dead / Constant):**
   - `Price (in rupees)` — **100% target leakage** (derived from `Amount / Super Area`).
   - `Description` — **100% leakage risk** (contains asking price text).
   - `Index` — arbitrary row ID.
   - `Dimensions`, `Plot Area` — **100% NULL**.
   - `Status` — **constant** (`Ready to Move`).
4. **High-Value Features to Engineer (in Task 02):**
   - `bhk` & `property_type` parsed from `Title`.
   - `locality` extracted from `Title` (post-`"in "`/`"sale "` heuristic, normalized per city).
   - `area_sqft` (unified via unit conversion) + **`area_type` binary flag** (`carpet` vs `super` — **essential** because Carpet Area carries a ~20% higher price/sq.ft. than Super Area!).
   - `floor_num`, `total_floors`, `floor_ratio` parsed from `Floor`.
   - `bathroom_num`, `balcony_num` (mapping `"> 10"` cleanly).
   - `parking_count`, `parking_type` parsed from `Car Parking` (capping anomalous values like `34 Covered`).
   - `furnishing`, `transaction`, `facing`, `overlooking`, `ownership`, `location` (city).
5. **Can EstateIQ Genuinely Support All Four Target Cities?**
   - **Bangalore (2,924 usable unique):** **YES** (or expand using `amitabhajoy/bengaluru-house-price-data` *only after* schema alignment & duplicate checking).
   - **Pune (2,174 usable unique):** **YES** (cleanest city in the dataset; 0.04% duplication).
   - **Mumbai (908 usable unique):** **PARTIAL / CAUTION** — usable inside a **pooled multi-city model** with strong regularization, but too sparse for fine-grained Mumbai neighborhood valuation without sourcing a larger real Mumbai dataset (e.g., 99acres).
   - **Nagpur (312 usable unique):** **NO (standalone) / LIMITED (pooled)** — only 312 usable unique flats. It can be served in a **pooled multi-city model with explicit wide confidence intervals and a clear "limited local sample (n=312)" disclaimer**, OR real Nagpur listings must be added before promising production-grade accuracy. **Do NOT fabricate or synthesize Nagpur rows.**
