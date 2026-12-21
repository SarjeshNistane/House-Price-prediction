# EstateIQ — Feature Engineering & Modeling Recommendations (for Task 04)

Evidence-backed recommendations based on Task 03 EDA (no models trained yet):

| Question | Recommendation | Evidence from EDA |
|---|---|---|
| **1. Keep `parking_invalid_flag`?** | **EXCLUDE** | Only 37 rows (0.59%), `r_s = -0.043`; reflects scraper/user input error rather than property value. |
| **2. Include `area_type`?** | **KEEP (Critical)** | Carpet-area listings have +24.7% (Nagpur) to +44.4% (Bangalore) higher median ₹/sq.ft. than Super-area listings. |
| **3. Are floor features redundant?** | **KEEP `floor_num` & `total_floors`; TEST dropping `floor_ratio`** | `total_floors` (`r_s = 0.443`) and `floor_num` (`0.322`) carry signal; `floor_ratio` (`-0.010`) shows almost zero monotonic association (test both linear & tree behavior in Task 04). |
| **4. Adjust `bhk` / `property_type`?** | **KEEP `bhk`; TEST dropping `property_type`** | `property_type` is 99.59% `Flat` (only 21 `Studio`, 5 `Apartment`); `bhk = 0.5` already encodes `Studio`. |
| **5. Is one pooled model reasonable?** | **YES (for v1)** | Pooling shares structural size/amenity signal across cities, especially helping Nagpur (n=312) and Mumbai (n=908). Include `city` as a categorical feature and allow nonlinear/interaction models (e.g., `city × area_sqft`, gradient boosting). |
| **6. Special treatment for city imbalance?** | **YES** | Always evaluate **per-city metrics** separately. Optionally compare unweighted vs. balanced/capped sample weights so Nagpur isn't drowned out by Bangalore. |
| **7. Which features should be excluded?** | **DROP `parking_open` (96.2% missing), `parking_invalid_flag`, and optionally `property_type`** | Plus keep `Price (in rupees)`, `Description`, `Index`, `Dimensions`, `Plot Area`, `Status`, `locality_candidate`, and `society_raw` strictly excluded. |
| **8. Use log-transformed target?** | **YES: `log1p_amount_inr`** | Reduces skewness from `+7.46` → `+0.65` and kurtosis from `+91.07` → `+0.65`. Always back-transform (`expm1`) for INR error reporting. |

### Recommended v1 Feature Set (16 Core Features)
- **Numeric (7):** `area_sqft`, `bhk`, `bathroom_num`, `balcony_num`, `floor_num`, `total_floors`, `parking_covered` *(plus `floor_ratio` in ablation)*
- **Binary flags (3):** `overlooking_park`, `overlooking_pool`, `overlooking_main_road`
- **Categorical (6):** `city`, `area_type`, `furnishing`, `transaction`, `facing`, `ownership`
- **Target:** `log1p_amount_inr` (evaluate back-transformed `amount_inr`)
- **Validation:** 5-fold Group-aware CV grouped by `(city, title_raw, area_sqft, amount_inr)` near-duplicate key (stratified by city where feasible), reporting overall + per-city error metrics.
