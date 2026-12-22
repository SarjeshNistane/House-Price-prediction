"""EstateIQ - Task 02: Reproducible Data Cleaning & Feature Engineering Pipeline.

Reads data/raw/house_prices.csv strictly read-only.
Outputs:
  - data/processed/estateiq_cleaned.csv        (all deduplicated target-4 records with flags)
  - data/processed/estateiq_training_ready.csv (leakage-free eligible records for v1 modeling)
  - reports/data_quality/cleaning_summary.csv
  - reports/data_quality/city_quality_summary.csv
  - reports/data_quality/feature_extraction_report.csv
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Optional, Tuple

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "data" / "raw" / "house_prices.csv"
PROCESSED_DIR = ROOT / "data" / "processed"

TARGET_CITY_MAP = {
    "bangalore": "Bangalore",
    "pune": "Pune",
    "mumbai": "Mumbai",
    "nagpur": "Nagpur",
}

UNIT_TO_SQFT = {
    "sqft": 1.0,
    "sqm": 10.7639,
    "sqyrd": 9.0,
    "acre": 43560.0,
    "hectare": 107639.0,
    "ground": 2400.0,
    "marla": 272.25,
    "biswa1": 1350.0,
    "biswa2": 1350.0,
    "bigha": 27000.0,
    "cent": 435.6,
    "aankadam": 72.0,
    "kanal": 5445.0,
    "rood": 10890.0,
    "kottah": 720.0,
}

MIN_VALID_AREA_SQFT = 100.0
MAX_VALID_AREA_SQFT = 50000.0
MAX_VALID_PARKING_COUNT = 10

# Columns strictly excluded from modeling outputs due to target leakage, ID, dead/constant status
LEAKAGE_COLS = ["Price (in rupees)", "Description"]
ID_AND_DEAD_COLS = ["Index", "Dimensions", "Plot Area", "Status"]


def normalize_city(val: object) -> Optional[str]:
    if pd.isna(val):
        return None
    key = str(val).strip().lower()
    return TARGET_CITY_MAP.get(key)


def parse_amount_inr(val: object) -> Tuple[float, str]:
    """Parse Indian asking-price text ('42 Lac', '1.40 Cr') into INR."""
    if pd.isna(val):
        return np.nan, "missing"
    s = str(val).strip()
    if s.lower() == "call for price":
        return np.nan, "call_for_price"
    m = re.match(r"^(\d+(?:\.\d+)?)\s*(Lac|Cr)$", s, flags=re.IGNORECASE)
    if not m:
        return np.nan, "unparseable"
    num = float(m.group(1))
    unit = m.group(2).lower()
    amount = num * (1e5 if unit == "lac" else 1e7)
    if amount <= 0:
        return np.nan, "non_positive"
    return amount, "valid"


def parse_area_value_unit(val: object) -> Tuple[float, Optional[str], float]:
    """Return (original_numeric_value, original_unit, area_in_sqft)."""
    if pd.isna(val):
        return np.nan, None, np.nan
    s = str(val).strip().replace(",", "")
    m = re.match(r"^(\d+(?:\.\d+)?)\s*([A-Za-z\-]+)$", s)
    if not m:
        return np.nan, None, np.nan
    num = float(m.group(1))
    unit = m.group(2).lower()
    factor = UNIT_TO_SQFT.get(unit)
    sqft = num * factor if factor is not None else np.nan
    return num, unit, sqft


def parse_floor(val: object) -> Tuple[float, float, float]:
    """Parse floor descriptions like '10 out of 11', 'Ground out of 4', or '4'."""
    if pd.isna(val):
        return np.nan, np.nan, np.nan
    s = str(val).strip()
    m = re.match(
        r"^(Ground|Upper Basement|Lower Basement|\d+)\s+out\s+of\s+(\d+)$",
        s,
        flags=re.IGNORECASE,
    )
    if m:
        raw_fl, raw_tot = m.group(1).lower(), m.group(2)
        if raw_fl == "ground":
            floor_num = 0.0
        elif raw_fl == "upper basement":
            floor_num = -1.0
        elif raw_fl == "lower basement":
            floor_num = -2.0
        else:
            floor_num = float(raw_fl)
        total_floors = float(raw_tot)
        if total_floors > 0 and floor_num <= total_floors:
            ratio = round(floor_num / total_floors, 4) if floor_num >= 0 else np.nan
            return floor_num, total_floors, ratio
        return floor_num, total_floors, np.nan

    if re.match(r"^\d+$", s):
        return float(s), np.nan, np.nan
    if s.lower() == "ground":
        return 0.0, np.nan, np.nan
    return np.nan, np.nan, np.nan


def parse_parking(val: object) -> Tuple[float, float, int]:
    """Parse '1 Covered', '2 Open', '1 Covered,' and flag impossible counts (>10)."""
    if pd.isna(val):
        return np.nan, np.nan, 0
    s = str(val).strip().rstrip(",").strip()
    if not s:
        return np.nan, np.nan, 0

    covered = np.nan
    open_p = np.nan
    invalid_flag = 0

    cov_m = re.search(r"(\d+)\s*Covered", s, flags=re.IGNORECASE)
    opn_m = re.search(r"(\d+)\s*Open", s, flags=re.IGNORECASE)

    if cov_m:
        c = int(cov_m.group(1))
        if 0 <= c <= MAX_VALID_PARKING_COUNT:
            covered = float(c)
        else:
            invalid_flag = 1
    if opn_m:
        o = int(opn_m.group(1))
        if 0 <= o <= MAX_VALID_PARKING_COUNT:
            open_p = float(o)
        else:
            invalid_flag = 1
    if not cov_m and not opn_m:
        invalid_flag = 1

    return covered, open_p, invalid_flag


def parse_count_field(val: object) -> float:
    """Parse Bathroom / Balcony counts including '> 10' -> 11."""
    if pd.isna(val):
        return np.nan
    s = str(val).strip()
    if s.startswith(">"):
        m = re.search(r"(\d+)", s)
        return float(int(m.group(1)) + 1) if m else np.nan
    try:
        return float(s)
    except ValueError:
        return np.nan


def parse_title(title: object, city_name: Optional[str] = None) -> Tuple[float, Optional[str], Optional[str]]:
    """Extract (bhk, property_type, locality_candidate) from listing Title.

    Strategy for locality_candidate:
      - Only extracts when a clear trailing phrase follows 'for sale ...'
      - Strips trailing city name if repeated
      - Preserves unrecognized values as None (never fabricates)
      - NOTE: locality_candidate is retained for audit/review ONLY and is
        excluded from v1 model-ready features until manually validated.
    """
    if pd.isna(title):
        return np.nan, None, None
    s = str(title).strip()

    # BHK
    bhk = np.nan
    if re.search(r"\bStudio\b", s, flags=re.IGNORECASE):
        bhk = 0.5
    else:
        gt_m = re.search(r">\s*(\d+)\s*BHK", s, flags=re.IGNORECASE)
        bhk_m = re.search(r"\b(\d+)\s*BHK\b", s, flags=re.IGNORECASE)
        if gt_m:
            bhk = float(int(gt_m.group(1)) + 1)
        elif bhk_m:
            bhk = float(bhk_m.group(1))

    # Property type
    prop_type = None
    pt_m = re.search(
        r"\b(Builder Floor|Farm House|Penthouse|Apartment|Studio|Villa|House|Flat|Duplex|Bungalow)\b",
        s,
        flags=re.IGNORECASE,
    )
    if pt_m:
        prop_type = pt_m.group(1).title()

    # Conservative locality candidate extraction (when no 'in <Society>' masks it)
    locality = None
    m_direct = re.search(r"\bfor\s+sale\s+(?!in\b)(.+)$", s, flags=re.IGNORECASE)
    if m_direct:
        loc_raw = m_direct.group(1).strip(" ,.-")
        if city_name:
            loc_raw = re.sub(rf",?\s*{re.escape(city_name)}$", "", loc_raw, flags=re.IGNORECASE).strip(" ,.-")
        # Reject obvious society-only/junk prefixes
        if 2 <= len(loc_raw) <= 60 and not re.search(r"\b(apt|appt|chs|residency|heights|towers|complex|villa|enclave)\b", loc_raw, flags=re.IGNORECASE):
            locality = loc_raw

    return bhk, prop_type, locality


def normalize_facing(val: object) -> str:
    if pd.isna(val):
        return "Unknown"
    s = re.sub(r"\s*-\s*", "-", str(val).strip())
    return s.title()


def run_pipeline(raw_path: Path = RAW_PATH, out_dir: Path = PROCESSED_DIR) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    df_raw = pd.read_csv(raw_path, low_memory=False)
    raw_total = len(df_raw)

    # Identify duplicate-detection columns (strictly exclude Index)
    cols_no_idx = [c for c in df_raw.columns if c.lower() != "index"]

    # Step 1: City filtering (keep 4 approved target cities; preserve raw elsewhere)
    df_raw["_city_norm"] = df_raw["location"].apply(normalize_city)
    outside_scope_count = int(df_raw["_city_norm"].isna().sum())
    df_v1 = df_raw[df_raw["_city_norm"].notna()].copy()
    v1_raw_count = len(df_v1)

    # Track per-city raw counts
    city_raw_counts = df_v1["_city_norm"].value_counts().to_dict()

    # Step 2: Exact duplicate removal (excluding Index)
    df_v1["_is_dup"] = df_v1.duplicated(subset=cols_no_idx, keep="first")
    city_dup_counts = df_v1.groupby("_city_norm")["_is_dup"].sum().astype(int).to_dict()
    total_dups_removed = int(df_v1["_is_dup"].sum())
    df = df_v1[~df_v1["_is_dup"]].copy().reset_index(drop=True)

    # Step 3: Parse Target Amount(in rupees)
    parsed_amt = df["Amount(in rupees)"].apply(parse_amount_inr)
    df["amount_inr"] = [x[0] for x in parsed_amt]
    df["amount_parse_status"] = [x[1] for x in parsed_amt]
    df["log1p_amount_inr"] = np.log1p(df["amount_inr"])

    # Step 4: Parse Carpet & Super Area (preserve original value, unit, and area_type)
    carpet_parsed = df["Carpet Area"].apply(parse_area_value_unit)
    super_parsed = df["Super Area"].apply(parse_area_value_unit)

    area_orig_val = []
    area_orig_unit = []
    area_sqft = []
    area_type = []
    area_issue = []

    for c_tup, s_tup in zip(carpet_parsed, super_parsed):
        if pd.notna(c_tup[2]):
            val, unit, sqft = c_tup
            atype = "carpet"
        elif pd.notna(s_tup[2]):
            val, unit, sqft = s_tup
            atype = "super"
        elif c_tup[1] is not None:
            val, unit, sqft = c_tup
            atype = "carpet"
        elif s_tup[1] is not None:
            val, unit, sqft = s_tup
            atype = "super"
        else:
            val, unit, sqft = np.nan, None, np.nan
            atype = "missing"

        if pd.isna(sqft):
            issue = "missing_area"
        elif sqft < MIN_VALID_AREA_SQFT:
            issue = "suspiciously_small_area"
        elif sqft > MAX_VALID_AREA_SQFT:
            issue = "suspiciously_large_area"
        else:
            issue = "none"

        area_orig_val.append(val)
        area_orig_unit.append(unit)
        area_sqft.append(round(sqft, 2) if pd.notna(sqft) else np.nan)
        area_type.append(atype)
        area_issue.append(issue)

    df["area_original_value"] = area_orig_val
    df["area_original_unit"] = area_orig_unit
    df["area_sqft"] = area_sqft
    df["area_type"] = area_type
    df["area_issue"] = area_issue
    df["area_valid_flag"] = (df["area_issue"] == "none").astype(int)

    # Step 5: Floor parsing
    floor_parsed = df["Floor"].apply(parse_floor)
    df["floor_num"] = [x[0] for x in floor_parsed]
    df["total_floors"] = [x[1] for x in floor_parsed]
    df["floor_ratio"] = [x[2] for x in floor_parsed]

    # Step 6: Parking parsing
    parking_parsed = df["Car Parking"].apply(parse_parking)
    df["parking_covered"] = [x[0] for x in parking_parsed]
    df["parking_open"] = [x[1] for x in parking_parsed]
    df["parking_invalid_flag"] = [x[2] for x in parking_parsed]

    # Step 7: Bathroom & Balcony counts
    df["bathroom_num"] = df["Bathroom"].apply(parse_count_field)
    df["balcony_num"] = df["Balcony"].apply(parse_count_field)

    # Step 8: Title parsing (BHK, property_type, conservative locality_candidate)
    title_parsed = [parse_title(t, c) for t, c in zip(df["Title"], df["_city_norm"])]
    df["bhk"] = [x[0] for x in title_parsed]
    df["property_type"] = [x[1] for x in title_parsed]
    df["locality_candidate"] = [x[2] for x in title_parsed]

    # Step 9: Categoricals & overlooking flags
    df["city"] = df["_city_norm"]
    df["furnishing"] = df["Furnishing"].fillna("Unknown").astype(str).str.strip()
    df["transaction"] = df["Transaction"].fillna("Unknown").astype(str).str.strip()
    df["facing"] = df["facing"].apply(normalize_facing)
    df["ownership"] = df["Ownership"].fillna("Unknown").astype(str).str.strip()
    df["overlooking_raw"] = df["overlooking"].fillna("Unknown").astype(str).str.strip()
    ov_lower = df["overlooking"].fillna("").astype(str).str.lower()
    df["overlooking_park"] = ov_lower.str.contains("garden/park").astype(int)
    df["overlooking_pool"] = ov_lower.str.contains("pool").astype(int)
    df["overlooking_main_road"] = ov_lower.str.contains("main road").astype(int)
    df["society_raw"] = df["Society"]
    df["title_raw"] = df["Title"]

    # Step 10: Near-duplicate investigation flag (do NOT delete automatically)
    near_dup_cols = ["city", "title_raw", "area_sqft", "amount_inr"]
    df["is_near_dup_flag"] = df.duplicated(subset=near_dup_cols, keep=False).astype(int)
    near_dup_count = int(df["is_near_dup_flag"].sum())

    # Step 11: Training eligibility rules
    df["is_rent_or_lease"] = (df["transaction"].str.lower() == "rent/lease").astype(int)
    df["is_extreme_price_flag"] = (df["amount_inr"] > 1e8).astype(int)  # >10 Cr flagged, NOT deleted
    df["training_eligible"] = (
        (df["amount_parse_status"] == "valid")
        & (df["is_rent_or_lease"] == 0)
        & (df["area_valid_flag"] == 1)
    ).astype(int)

    # Reason code for exclusion
    def excl_reason(row) -> str:
        reasons = []
        if row["amount_parse_status"] != "valid":
            reasons.append(row["amount_parse_status"])
        if row["is_rent_or_lease"] == 1:
            reasons.append("rent_or_lease")
        if row["area_issue"] != "none":
            reasons.append(row["area_issue"])
        return ";".join(reasons) if reasons else "eligible"

    df["eligibility_status"] = df.apply(excl_reason, axis=1)

    # Save cleaned dataset (standardized, NO leakage columns Price/Description, NO Index/Dimensions/Plot Area/Status)
    cleaned_cols = [
        "city", "amount_inr", "log1p_amount_inr", "amount_parse_status",
        "is_extreme_price_flag", "is_rent_or_lease",
        "area_original_value", "area_original_unit", "area_sqft", "area_type",
        "area_valid_flag", "area_issue",
        "bhk", "property_type", "locality_candidate",
        "floor_num", "total_floors", "floor_ratio",
        "bathroom_num", "balcony_num",
        "parking_covered", "parking_open", "parking_invalid_flag",
        "furnishing", "transaction", "facing", "ownership",
        "overlooking_raw", "overlooking_park", "overlooking_pool", "overlooking_main_road",
        "society_raw", "title_raw", "is_near_dup_flag",
        "training_eligible", "eligibility_status",
    ]
    cleaned_df = df[cleaned_cols].copy()
    cleaned_path = out_dir / "estateiq_cleaned.csv"
    cleaned_df.to_csv(cleaned_path, index=False)

    # Save training-ready dataset (strictly eligible, leakage-free, excludes unvalidated locality_candidate)
    model_cols = [
        "city", "amount_inr", "log1p_amount_inr",
        "area_sqft", "area_type",
        "bhk", "property_type",
        "floor_num", "total_floors", "floor_ratio",
        "bathroom_num", "balcony_num",
        "parking_covered", "parking_open", "parking_invalid_flag",
        "furnishing", "transaction", "facing", "ownership",
        "overlooking_park", "overlooking_pool", "overlooking_main_road",
    ]
    training_df = df.loc[df["training_eligible"] == 1, model_cols].copy()
    training_path = out_dir / "estateiq_training_ready.csv"
    training_df.to_csv(training_path, index=False)

    # Reports
    additional_excl = int((df["training_eligible"] == 0).sum())
    summary_rows = [
        ("raw_dataset_total_rows", raw_total, "All 81 cities in data/raw/house_prices.csv"),
        ("outside_v1_target_cities", outside_scope_count, "77 cities kept outside v1 training scope"),
        ("v1_target_cities_raw_rows", v1_raw_count, "Bangalore, Pune, Mumbai, Nagpur raw rows"),
        ("exact_duplicates_removed_excl_index", total_dups_removed, "Removed via duplicated(subset=cols_excl_Index)"),
        ("cleaned_deduplicated_rows", len(cleaned_df), "Saved to data/processed/estateiq_cleaned.csv"),
        ("additional_quality_exclusions", additional_excl, "Call for Price / missing or invalid area / rent"),
        ("training_ready_eligible_rows", len(training_df), "Saved to data/processed/estateiq_training_ready.csv"),
        ("near_duplicate_flagged_rows", near_dup_count, "Flagged on (city, title, area_sqft, amount_inr); NOT deleted"),
    ]
    pd.DataFrame(summary_rows, columns=["metric", "count", "notes"]).to_csv(
        ROOT / "reports" / "data_quality" / "cleaning_summary.csv", index=False
    )

    city_rows = []
    for city in ["Bangalore", "Pune", "Mumbai", "Nagpur"]:
        sub = df[df["city"] == city]
        raw_n = city_raw_counts.get(city, 0)
        dup_n = city_dup_counts.get(city, 0)
        elig = sub[sub["training_eligible"] == 1]
        city_rows.append({
            "city": city,
            "raw_rows": raw_n,
            "duplicates_removed": dup_n,
            "duplicate_pct": round(dup_n / raw_n * 100, 2) if raw_n else 0.0,
            "cleaned_rows": len(sub),
            "call_for_price_excluded": int((sub["amount_parse_status"] == "call_for_price").sum()),
            "missing_area_excluded": int((sub["area_issue"] == "missing_area").sum()),
            "invalid_area_excluded": int(sub["area_issue"].isin(["suspiciously_small_area", "suspiciously_large_area"]).sum()),
            "rent_lease_excluded": int((sub["is_rent_or_lease"] == 1).sum()),
            "total_additional_exclusions": int((sub["training_eligible"] == 0).sum()),
            "training_ready_rows": len(elig),
            "training_ready_pct_of_raw": round(len(elig) / raw_n * 100, 2) if raw_n else 0.0,
            "training_ready_pct_of_cleaned": round(len(elig) / len(sub) * 100, 2) if len(sub) else 0.0,
            "extreme_price_flagged_gt_10cr": int((elig["is_extreme_price_flag"] == 1).sum()),
            "median_amount_inr": round(float(elig["amount_inr"].median()), 0) if len(elig) else np.nan,
            "median_area_sqft": round(float(elig["area_sqft"].median()), 1) if len(elig) else np.nan,
            "missing_society_pct": round(sub["society_raw"].isna().mean() * 100, 2),
        })
    pd.DataFrame(city_rows).to_csv(ROOT / "reports" / "data_quality" / "city_quality_summary.csv", index=False)

    feat_rows = []
    for col in cleaned_cols:
        s = cleaned_df[col]
        nn = int(s.notna().sum())
        feat_rows.append({
            "feature_name": col,
            "in_training_ready": col in model_cols,
            "dtype": str(s.dtype),
            "non_null_count": nn,
            "missing_count": int(s.isna().sum()),
            "missing_pct": round(s.isna().mean() * 100, 2),
            "extraction_success_pct": round(nn / len(cleaned_df) * 100, 2) if len(cleaned_df) else 0.0,
            "nunique": int(s.nunique(dropna=True)),
        })
    pd.DataFrame(feat_rows).to_csv(ROOT / "reports" / "data_quality" / "feature_extraction_report.csv", index=False)

    return {
        "raw_total": raw_total,
        "outside_scope": outside_scope_count,
        "v1_raw": v1_raw_count,
        "dups_removed": total_dups_removed,
        "cleaned_rows": len(cleaned_df),
        "additional_excl": additional_excl,
        "training_ready_rows": len(training_df),
        "near_dup_flagged": near_dup_count,
        "amount_parse_rate": round((df["amount_parse_status"] == "valid").mean() * 100, 2),
        "area_parse_rate": round((df["area_sqft"].notna()).mean() * 100, 2),
        "bhk_parse_rate": round(df["bhk"].notna().mean() * 100, 2),
        "prop_type_parse_rate": round(df["property_type"].notna().mean() * 100, 2),
        "locality_extract_rate": round(df["locality_candidate"].notna().mean() * 100, 2),
        "floor_parse_rate": round(df["floor_num"].notna().mean() * 100, 2),
        "parking_invalid_count": int(df["parking_invalid_flag"].sum()),
    }


if __name__ == "__main__":
    stats = run_pipeline()
    print("=== ESTATEIQ TASK 02 CLEANING PIPELINE COMPLETE ===")
    for k, v in stats.items():
        print(f"  {k:25s}: {v}")
