# EstateIQ — Key EDA Insights Summary

1. **Log transformation is essential:** Raw asking price has skewness `+7.46` and excess kurtosis `+91.07`. `log1p(amount_inr)` reduces skewness to `+0.65` and kurtosis to `+0.65`.
2. **Carpet vs. Super area is a huge confounder:** Across all 4 cities, `carpet` listings command **+25% to +44%** higher median price/sq.ft. than `super` listings. Dropping `area_type` would inject systematic pricing error.
3. **City regimes are starkly different:** Mumbai's median asking price (₹2.10 Cr; ₹27,118/sq.ft.) is **4.2×** Nagpur's (₹50.0 Lac; ₹5,183/sq.ft.) and **3.0×** Pune's (₹70.0 Lac; ₹8,042/sq.ft.), making `city` and city×area interactions central to pooled modeling.
4. **Severe sample-size imbalance:** Bangalore + Pune account for **80.7%** of data; Nagpur has only **312** rows (**4.9%**). Overall pooled metrics will hide Nagpur/Mumbai errors unless per-city metrics are reported separately.
5. **Strong size-feature cluster:** `bathroom_num` (`r_s = 0.675`), `bhk` (`0.644`), and `area_sqft` (`0.615`) drive asking price most strongly and are mutually collinear (`0.77–0.86`).
6. **High missingness in parking:** `parking_open` is **96.2% missing** (99.15% in Bangalore); `parking_covered` is **61.0% missing** — do not impute these blindly as zeros without testing a missing indicator.
7. **Near-duplicates require group-aware splitting:** 284 eligible rows belong to near-duplicate groups and must remain together in the same train/test partition.
8. **Suspicious data artifact detected:** One Bangalore row lists `Studio (0.5 BHK)` with `40,000 sq.ft.` for ₹16 Cr. Keep flagged for sensitivity analysis in Task 04 rather than silently dropping.
