"""EstateIQ - Extended Input Validation & Extrapolation Warning Utility.

Distinguishes 5 warning tiers without silently clipping values:
  1. invalid_input              - non-finite, negative area/price, impossible BHK/floor
  2. unsupported_category       - unsupported city or unseen categorical value
  3. unseen_combination         - rare/unseen (city, area_type, bhk) tuple
  4. out_of_range_numeric       - numeric feature outside training [min, max]
  5. high_uncertainty_warning   - extreme 1% tail or low-sample/high-dispersion city
"""

from __future__ import annotations

from typing import Dict, List

import numpy as np
import pandas as pd

SUPPORTED_CITIES = {"Bangalore", "Pune", "Mumbai", "Nagpur"}
LOW_SAMPLE_CITIES = {"Nagpur"}
HIGH_DISPERSION_CITIES = {"Mumbai"}


def fit_reference_profile(df_ref: pd.DataFrame, num_cols: List[str], cat_cols: List[str]) -> dict:
    bounds = {}
    for col in num_cols:
        s = df_ref[col].dropna()
        bounds[col] = {
            "min": float(s.min()),
            "max": float(s.max()),
            "p01": float(s.quantile(0.01)),
            "p99": float(s.quantile(0.99)),
        }
    categories = {col: sorted(df_ref[col].dropna().astype(str).unique().tolist()) for col in cat_cols}
    combos = set(
        zip(
            df_ref["city"].astype(str),
            df_ref["area_type"].astype(str),
            df_ref["bhk"].fillna(-1).astype(float).round(1),
        )
    )
    return {
        "numeric_bounds": bounds,
        "known_categories": categories,
        "known_city_area_bhk_combos": [[a, b, c] for a, b, c in sorted(combos)],
    }


def assess_property_warnings(record: Dict[str, object], profile: dict) -> dict:
    invalid_input: List[str] = []
    unsupported_category: List[str] = []
    unseen_combination: List[str] = []
    out_of_range_numeric: List[str] = []
    high_uncertainty_warning: List[str] = []

    # 1. Invalid inputs
    area = record.get("area_sqft")
    if area is None or (isinstance(area, float) and np.isnan(area)):
        invalid_input.append("area_sqft is missing")
    else:
        try:
            a_val = float(area)
            if not np.isfinite(a_val) or a_val <= 0:
                invalid_input.append(f"area_sqft={a_val} must be finite and > 0")
        except (TypeError, ValueError):
            invalid_input.append(f"area_sqft={area!r} is not numeric")

    bhk = record.get("bhk")
    if bhk is not None and not (isinstance(bhk, float) and np.isnan(bhk)):
        try:
            b_val = float(bhk)
            if not np.isfinite(b_val) or b_val <= 0:
                invalid_input.append(f"bhk={b_val} must be positive")
        except (TypeError, ValueError):
            invalid_input.append(f"bhk={bhk!r} is not numeric")

    # 2. Unsupported categories
    city = str(record.get("city", "")).strip()
    if city not in SUPPORTED_CITIES:
        unsupported_category.append(f"city={city!r} is not in supported v1 cities {sorted(SUPPORTED_CITIES)}")

    for col, known in profile["known_categories"].items():
        val = record.get(col)
        if val is None or (isinstance(val, float) and np.isnan(val)):
            continue
        if str(val) not in known:
            unsupported_category.append(f"{col}={val!r} unseen during training")

    # 3. Unseen (city, area_type, bhk) combination
    combos = {tuple(x) for x in profile["known_city_area_bhk_combos"]}
    if city in SUPPORTED_CITIES and record.get("area_type") is not None:
        bhk_key = -1.0 if (bhk is None or (isinstance(bhk, float) and np.isnan(bhk))) else round(float(bhk), 1)
        tup = (city, str(record.get("area_type")), bhk_key)
        if tup not in combos:
            unseen_combination.append(f"Unseen combination city={tup[0]}, area_type={tup[1]}, bhk={tup[2]}")

    # 4. Out-of-range numeric & 5. Extreme tail / city uncertainty
    for col, b in profile["numeric_bounds"].items():
        val = record.get(col)
        if val is None or (isinstance(val, float) and np.isnan(val)):
            continue
        try:
            fv = float(val)
        except (TypeError, ValueError):
            continue
        if not np.isfinite(fv):
            invalid_input.append(f"{col}={fv} is not finite")
            continue
        if fv < b["min"] or fv > b["max"]:
            out_of_range_numeric.append(f"{col}={fv:g} outside training range [{b['min']:g}, {b['max']:g}]")
        elif fv < b["p01"] or fv > b["p99"]:
            high_uncertainty_warning.append(f"{col}={fv:g} lies in extreme 1% training tail")

    if city in LOW_SAMPLE_CITIES:
        high_uncertainty_warning.append(f"{city} has limited training data (n=249 dev, n=63 test, R2=0.176 on test); interpret estimate cautiously")
    if city in HIGH_DISPERSION_CITIES:
        high_uncertainty_warning.append(f"{city} shows high intra-city price dispersion (RMSE_log=0.452 on test) due to unobserved micro-locality")

    has_warnings = bool(
        invalid_input or unsupported_category or unseen_combination or out_of_range_numeric or high_uncertainty_warning
    )
    return {
        "has_warnings": has_warnings,
        "invalid_input": invalid_input,
        "unsupported_category": unsupported_category,
        "unseen_combination": unseen_combination,
        "out_of_range_numeric": out_of_range_numeric,
        "high_uncertainty_warning": high_uncertainty_warning,
    }
