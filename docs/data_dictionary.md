# EstateIQ — Data Dictionary (`juhibhojani/house-price`)

**Raw File:** `data/raw/house_prices.csv`  
**Rows:** 187,531 raw (68,192 unique excluding `Index`)  
**Columns:** 21  
**File Size:** 106,149,815 bytes (~101.2 MB)  

| # | Column Name | Raw Dtype | Null % | Unique Values | Meaning / Unit | Data Quality & Leakage Notes | Recommended Modeling Action |
|---:|---|---|---:|---:|---|---|---|
| 1 | `Index` | `int64` | 0.00% | 187,531 | 0-based sequential row identifier | Unique per row, masks 119,339 exact duplicates across all other columns | **DROP** (ID) |
| 2 | `Title` | `object` | 0.00% | 32,446 | Listing headline (e.g. `2 BHK Ready to Occupy Flat for sale in ...`) | Encodes BHK, property type (`Flat`/`Studio`), society, and locality | **PARSE** → `bhk`, `property_type`, `locality`; then drop raw text |
| 3 | `Description` | `object` | 1.61% | 65,634 | Free-text listing description | **Severe target leakage**: ~100% of sampled descriptions mention price/currency terms (`Lac`, `Cr`, `Rs`, `₹`) | **DROP** (leakage) |
| 4 | `Amount(in rupees)` | `object` | 0.00% raw / **5.16% unparseable** | 1,561 | **Total asking price** as text (`42 Lac`, `1.40 Cr`, `Call for Price`) | 9,684 rows are `"Call for Price"`; 4 outliers > ₹100 Cr (max ₹1,400.3 Cr) | **TARGET** (parse to numeric INR, drop unparseable/outliers, model as `log1p(amount_inr)`) |
| 5 | `Price (in rupees)` | `float64` | 9.42% | 10,958 | **Price per sq.ft.** (INR/sq.ft.), mislabeled column name | **100% TARGET LEAKAGE**: `Amount / Super Area` equals this within 2% on 100.00% of Super Area rows; 11 zeros; max ₹67,00,000/sq.ft. | **DROP** (leakage; use only for audit/EDA checks) |
| 6 | `location` | `object` | 0.00% | 81 | Slugged city name (`bangalore`, `pune`, `mumbai`, `nagpur`, etc.) | City-level only; MMR split into `mumbai`, `thane`, `navi-mumbai`, etc. No locality granularity | **KEEP** (categorical feature `city`) |
| 7 | `Carpet Area` | `object` | 43.02% | 2,758 | Usable interior floor area with mixed units (`sqft`, `sqyrd`, `sqm`, etc.) | **Mutually exclusive** with `Super Area` (0 rows have both); 1,726 rows < 100 sq.ft. | **MERGE** with `Super Area` into `area_sqft` + `area_type` flag |
| 8 | `Status` | `object` | 0.33% | 1 | Construction/possession status (`Ready to Move`) | **Constant column** (1 unique value across 186,916 non-null rows); no possession dates | **DROP** (zero variance) |
| 9 | `Floor` | `object` | 3.77% | 947 | Floor info string (e.g., `10 out of 11`, `Ground out of 4`) | Needs parsing into `floor_num` and `total_floors` | **PARSE** → `floor_num`, `total_floors`, `floor_ratio` |
| 10 | `Transaction` | `object` | 0.04% | 4 | Listing type: `Resale`, `New Property`, `Other`, `Rent/Lease` | Contains **2 `Rent/Lease` rows** mixed into a sale dataset | **FILTER** out `Rent/Lease`; **KEEP** as categorical |
| 11 | `Furnishing` | `object` | 1.54% | 3 | `Semi-Furnished`, `Unfurnished`, `Furnished` | Clean low-missingness categorical | **KEEP** (impute `"Unknown"`) |
| 12 | `facing` | `object` | 37.45% | 8 | Compass orientation (`East`, `North - East`, etc.) | High missingness; inconsistent spacing (`South -West`) | **KEEP** (normalize labels, impute `"Unknown"`) |
| 13 | `overlooking` | `object` | 43.43% | 19 | Multi-label view string (`Garden/Park, Pool, Main Road`) | High missingness; order-dependent combinations | **PARSE** into binary flags (`has_park`, `has_pool`, `has_main_road`) |
| 14 | `Society` | `object` | 58.49% | 10,376 | Housing society / project name | Very high cardinality & **100.00% NULL in Bangalore** | **CAUTION**: optional / frequency-encoded only |
| 15 | `Bathroom` | `object` | 0.44% | 11 | Bathroom count (`1`..`10`, `> 10`) | String type because of `> 10` (35 rows) | **PARSE** to numeric (`> 10` → 11) |
| 16 | `Balcony` | `object` | 26.09% | 11 | Balcony count (`1`..`10`, `> 10`) | String type because of `> 10` (22 rows); moderate missingness | **PARSE** to numeric + missing flag |
| 17 | `Car Parking` | `object` | 55.11% | 229 | Parking count & type (`1 Covered`, `2 Open`, `1 Covered,`) | Corrupted counts (e.g., `34 Covered`: 573 rows; `10 Open`: 846 rows); trailing commas | **PARSE** → `parking_covered`, `parking_open` with outlier cap |
| 18 | `Ownership` | `object` | 34.94% | 4 | `Freehold`, `Leasehold`, `Co-operative Society`, `Power Of Attorney` | High missingness | **KEEP** (impute `"Unknown"`) |
| 19 | `Super Area` | `object` | 57.42% | 2,976 | Super built-up area with mixed units (`sqft`, `sqyrd`, `sqm`, etc.) | **Mutually exclusive** with `Carpet Area`; ~20% larger than carpet area for same flat | **MERGE** with `Carpet Area` into `area_sqft` + `area_type` flag |
| 20 | `Dimensions` | `float64` | **100.00%** | 0 | Plot/room dimensions | Completely empty column | **DROP** (empty) |
| 21 | `Plot Area` | `float64` | **100.00%** | 0 | Land plot area | Completely empty column | **DROP** (empty) |
