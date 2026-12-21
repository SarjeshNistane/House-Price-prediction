# EstateIQ — Processed Data Dictionary

Defines all columns in `data/processed/estateiq_training_ready.csv` (6,318 rows × 22 cols) and additional audit columns in `data/processed/estateiq_cleaned.csv` (6,507 rows × 36 cols).

## A. Modeling Dataset (`estateiq_training_ready.csv`)

| Column | Type | Role | Description & Rules |
|---|---|---|---|
| `city` | string | Feature | Normalized target city (`Bangalore`, `Pune`, `Mumbai`, `Nagpur`). No sub-cities merged. |
| `amount_inr` | float | Target (raw) | Total property **asking price** in INR (parsed from `Lac`/`Cr`). Not verified transaction value. |
| `log1p_amount_inr` | float | Target (model) | `log1p(amount_inr)` for variance stabilization in regression. |
| `area_sqft` | float | Feature | Standardized floor area in sq.ft. (`100` to `50,000` sq.ft. eligible range). |
| `area_type` | string | Feature | `carpet` or `super` — indicates which raw area column supplied `area_sqft`. |
| `bhk` | float | Feature | Bedroom configuration parsed from `Title` (`Studio` = `0.5`, `> 10 BHK` = `11`). |
| `property_type` | string | Feature | Property type parsed from `Title` (`Flat`, `Studio`, `Apartment`, `Builder Floor`). |
| `floor_num` | float | Feature | Floor level (`Ground` = `0`, `Upper Basement` = `-1`, `Lower Basement` = `-2`). |
| `total_floors` | float | Feature | Total floors in building parsed from `X out of Y`. |
| `floor_ratio` | float | Feature | `floor_num / total_floors` (0.0–1.0) where valid (`floor_num >= 0`, `floor_num <= total_floors`). |
| `bathroom_num` | float | Feature | Bathroom count (`> 10` mapped to `11`). |
| `balcony_num` | float | Feature | Balcony count (`> 10` mapped to `11`). |
| `parking_covered` | float | Feature | Valid covered parking count (`0`–`10`); invalid values (`> 10`) set to `NaN`. |
| `parking_open` | float | Feature | Valid open parking count (`0`–`10`); invalid values (`> 10`) set to `NaN`. |
| `parking_invalid_flag` | int (0/1) | Feature/Flag | `1` when raw parking string had impossible count (`> 10`) or unparseable format. |
| `furnishing` | string | Feature | `Furnished`, `Semi-Furnished`, `Unfurnished`, or `Unknown`. |
| `transaction` | string | Feature | `Resale`, `New Property`, `Other`, or `Unknown` (`Rent/Lease` excluded). |
| `facing` | string | Feature | Normalized compass direction (`East`, `North-East`, etc.) or `Unknown`. |
| `ownership` | string | Feature | `Freehold`, `Leasehold`, `Co-operative Society`, `Power Of Attorney`, or `Unknown`. |
| `overlooking_park` | int (0/1) | Feature | `1` if `overlooking` mentions `Garden/Park`. |
| `overlooking_pool` | int (0/1) | Feature | `1` if `overlooking` mentions `Pool`. |
| `overlooking_main_road` | int (0/1) | Feature | `1` if `overlooking` mentions `Main Road`. |

## B. Additional Audit Columns (`estateiq_cleaned.csv` only)

| Column | Description |
|---|---|
| `amount_parse_status` | `valid`, `call_for_price`, `missing`, `non_positive`, or `unparseable`. |
| `is_extreme_price_flag` | `1` if `amount_inr > 10 Cr` (flagged for EDA review, NOT deleted). |
| `is_rent_or_lease` | `1` if `transaction == 'Rent/Lease'`. |
| `area_original_value` | Unconverted numeric value from raw area string. |
| `area_original_unit` | Original unit (`sqft`, `sqm`, `marla`, etc.). |
| `area_valid_flag` | `1` if `area_sqft` is valid (`100`–`50,000` sq.ft.). |
| `area_issue` | `none`, `missing_area`, `suspiciously_small_area`, or `suspiciously_large_area`. |
| `locality_candidate` | Conservative regex extraction from `Title` (29.03% coverage; excluded from model-ready). |
| `overlooking_raw` | Unparsed `overlooking` string (`Unknown` when missing). |
| `society_raw` | Raw `Society` column (100% null in Bangalore; excluded from v1 training). |
| `title_raw` | Original `Title` preserved verbatim for manual auditing. |
| `is_near_dup_flag` | `1` if `(city, title_raw, area_sqft, amount_inr)` appears ≥2 times. |
| `training_eligible` | `1` if row passes all v1 eligibility rules, else `0`. |
| `eligibility_status` | `eligible` or semicolon-delimited exclusion reason(s). |
