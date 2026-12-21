"""EstateIQ - Task 03: Comprehensive, Reproducible Exploratory Data Analysis.

Reads processed datasets strictly read-only:
  - data/processed/estateiq_training_ready.csv
  - data/processed/estateiq_cleaned.csv

NO model training, NO synthetic data, NO external merges, NO raw dataset edits.
Target-derived price_per_sqft is computed STRICTLY for EDA visualization and
is NEVER saved to any modeling dataset or treated as a feature.
"""

from __future__ import annotations

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
TRAIN_PATH = ROOT / "data" / "processed" / "estateiq_training_ready.csv"
CLEANED_PATH = ROOT / "data" / "processed" / "estateiq_cleaned.csv"
EDA_DIR = ROOT / "reports" / "eda"
PLOT_DIR = EDA_DIR / "plots"

CITY_ORDER = ["Bangalore", "Pune", "Mumbai", "Nagpur"]
CITY_PALETTE = {
    "Bangalore": "#2563EB",
    "Pune": "#059669",
    "Mumbai": "#DC2626",
    "Nagpur": "#D97706",
}

sns.set_theme(style="whitegrid", context="notebook")
plt.rcParams["figure.dpi"] = 140
plt.rcParams["savefig.bbox"] = "tight"


def cr_label(x: float) -> str:
    if x >= 1e7:
        return f"₹{x/1e7:.2f} Cr"
    return f"₹{x/1e5:.1f} Lac"


def run_eda() -> None:
    EDA_DIR.mkdir(parents=True, exist_ok=True)
    PLOT_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(TRAIN_PATH)
    cleaned = pd.read_csv(CLEANED_PATH)
    eligible_audit = cleaned[cleaned["training_eligible"] == 1].reset_index(drop=True)

    # Phase 1: Dataset Verification
    print("=== PHASE 1: DATASET VERIFICATION ===")
    print(f"training_ready shape: {df.shape[0]:,} rows x {df.shape[1]} cols")
    print(f"cleaned shape:        {cleaned.shape[0]:,} rows x {cleaned.shape[1]} cols")
    assert len(df) == len(eligible_audit), "Mismatch between training_ready and eligible subset of cleaned!"
    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    cat_cols = df.select_dtypes(exclude=[np.number]).columns.tolist()
    print(f"Numeric columns ({len(num_cols)}): {num_cols}")
    print(f"Categorical columns ({len(cat_cols)}): {cat_cols}")
    print(f"City distribution: {df['city'].value_counts().reindex(CITY_ORDER).to_dict()}")
    print(f"Target nulls: amount_inr={df['amount_inr'].isna().sum()}, log1p_amount_inr={df['log1p_amount_inr'].isna().sum()}")
    print(f"Projected duplicate rows (on 22 model cols): {df.duplicated().sum()}")
    print(f"Extreme price (>10 Cr) count in eligible set: {eligible_audit['is_extreme_price_flag'].sum()}")
    print(f"Near-dup flagged rows in eligible set: {eligible_audit['is_near_dup_flag'].sum()}")
    print(f"Parking invalid flag == 1 count: {df['parking_invalid_flag'].sum()}")

    # EDA-only price per sqft (NEVER used as model input)
    eda_ppsf = df["amount_inr"] / df["area_sqft"]

    # Phase 2: Target Variable Analysis
    print("\n=== PHASE 2: TARGET VARIABLE ANALYSIS ===")
    target_rows = []
    for scope, sub in [("ALL", df)] + [(c, df[df["city"] == c]) for c in CITY_ORDER]:
        for col in ["amount_inr", "log1p_amount_inr"]:
            s = sub[col]
            target_rows.append({
                "scope": scope,
                "column": col,
                "count": int(len(s)),
                "mean": round(float(s.mean()), 4),
                "median": round(float(s.median()), 4),
                "std": round(float(s.std()), 4),
                "min": round(float(s.min()), 4),
                "p01": round(float(s.quantile(0.01)), 4),
                "p05": round(float(s.quantile(0.05)), 4),
                "p25": round(float(s.quantile(0.25)), 4),
                "p75": round(float(s.quantile(0.75)), 4),
                "p95": round(float(s.quantile(0.95)), 4),
                "p99": round(float(s.quantile(0.99)), 4),
                "max": round(float(s.max()), 4),
                "skewness": round(float(stats.skew(s)), 4),
                "kurtosis_excess": round(float(stats.kurtosis(s)), 4),
            })
    target_df = pd.DataFrame(target_rows)
    target_df.to_csv(EDA_DIR / "target_distribution.csv", index=False)
    print(target_df[target_df["scope"] == "ALL"][["column", "mean", "median", "std", "min", "max", "skewness", "kurtosis_excess"]].to_string(index=False))

    # Plot 1: Target distribution
    fig, axes = plt.subplots(1, 3, figsize=(16, 4.5))
    axes[0].hist(df["amount_inr"] / 1e7, bins=60, color="#2563EB", alpha=0.85, edgecolor="white")
    axes[0].set_title("Raw Asking Price (INR Crores)")
    axes[0].set_xlabel("Asking Price (Cr INR)")
    axes[0].set_ylabel("Count")
    axes[1].hist(df["log1p_amount_inr"], bins=50, color="#059669", alpha=0.85, edgecolor="white")
    axes[1].set_title("Log-Transformed Asking Price: log1p(amount_inr)")
    axes[1].set_xlabel("log1p(amount_inr)")
    axes[1].set_ylabel("Count")
    sns.boxplot(x=df["amount_inr"] / 1e7, ax=axes[2], color="#F59E0B")
    axes[2].set_title("Raw Asking Price Box Plot (Right-Skewed)")
    axes[2].set_xlabel("Asking Price (Cr INR)")
    fig.suptitle("EstateIQ Target Variable Distribution (n = 6,318)", fontweight="bold", y=1.03)
    fig.savefig(PLOT_DIR / "01_target_distribution.png")
    plt.close(fig)

    # Phase 3: City-Wise Analysis
    print("\n=== PHASE 3: CITY-WISE ANALYSIS ===")
    city_rows = []
    for city in CITY_ORDER:
        m = df["city"] == city
        sub = df[m]
        ppsf = eda_ppsf[m]
        at_vc = sub["area_type"].value_counts(normalize=True) * 100
        bhk_mode = sub["bhk"].mode().iloc[0] if sub["bhk"].notna().any() else np.nan
        city_rows.append({
            "city": city,
            "n_records": int(len(sub)),
            "share_pct": round(len(sub) / len(df) * 100, 2),
            "mean_amount_inr": round(float(sub["amount_inr"].mean()), 0),
            "median_amount_inr": round(float(sub["amount_inr"].median()), 0),
            "std_amount_inr": round(float(sub["amount_inr"].std()), 0),
            "min_amount_inr": round(float(sub["amount_inr"].min()), 0),
            "p25_amount_inr": round(float(sub["amount_inr"].quantile(0.25)), 0),
            "p75_amount_inr": round(float(sub["amount_inr"].quantile(0.75)), 0),
            "p95_amount_inr": round(float(sub["amount_inr"].quantile(0.95)), 0),
            "max_amount_inr": round(float(sub["amount_inr"].max()), 0),
            "median_area_sqft": round(float(sub["area_sqft"].median()), 1),
            "median_eda_price_per_sqft": round(float(ppsf.median()), 0),
            "mean_eda_price_per_sqft": round(float(ppsf.mean()), 0),
            "carpet_pct": round(float(at_vc.get("carpet", 0.0)), 2),
            "super_pct": round(float(at_vc.get("super", 0.0)), 2),
            "mode_bhk": bhk_mode,
            "pct_2bhk": round(float((sub["bhk"] == 2).mean() * 100), 2),
            "pct_3bhk": round(float((sub["bhk"] == 3).mean() * 100), 2),
            "extreme_gt_10cr_count": int((sub["amount_inr"] > 1e8).sum()),
        })
    city_df = pd.DataFrame(city_rows)
    city_df.to_csv(EDA_DIR / "city_analysis.csv", index=False)
    print(city_df[["city", "n_records", "share_pct", "median_amount_inr", "median_area_sqft", "median_eda_price_per_sqft", "carpet_pct", "super_pct"]].to_string(index=False))

    # Plot 2: City price comparison & sample sizes
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    counts = df["city"].value_counts().reindex(CITY_ORDER)
    bars = axes[0].bar(counts.index, counts.values, color=[CITY_PALETTE[c] for c in CITY_ORDER])
    axes[0].set_title("Eligible Record Counts by City (Sample-Size Imbalance)")
    axes[0].set_ylabel("Number of Listings")
    for b, v in zip(bars, counts.values):
        axes[0].text(b.get_x() + b.get_width() / 2, v + 50, f"{v:,}\n({v/len(df)*100:.1f}%)", ha="center", va="bottom", fontsize=9)
    sns.violinplot(data=df, x="city", y="log1p_amount_inr", order=CITY_ORDER, palette=CITY_PALETTE, hue="city", legend=False, ax=axes[1], cut=0)
    axes[1].set_title("log1p(Asking Price) Distribution by City")
    axes[1].set_ylabel("log1p(amount_inr)")
    axes[1].set_xlabel("")
    fig.suptitle("City-Wise Coverage & Asking Price Distributions", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "02_city_price_comparison.png")
    plt.close(fig)

    # Phase 4: Area Analysis
    print("\n=== PHASE 4: AREA & AREA-TYPE ANALYSIS ===")
    area_summary = df.assign(eda_ppsf=eda_ppsf).groupby(["city", "area_type"]).agg(
        n=("area_sqft", "count"),
        median_area=("area_sqft", "median"),
        median_price=("amount_inr", "median"),
        median_ppsf=("eda_ppsf", "median"),
    ).round(1)
    print(area_summary.to_string())

    # Plot 3: Area vs Price
    fig, axes = plt.subplots(1, 2, figsize=(14, 5.5))
    for city in CITY_ORDER:
        sub = df[df["city"] == city]
        axes[0].scatter(sub["area_sqft"], sub["amount_inr"] / 1e7, s=12, alpha=0.35, label=city, color=CITY_PALETTE[city])
        axes[1].scatter(np.log1p(sub["area_sqft"]), sub["log1p_amount_inr"], s=12, alpha=0.35, label=city, color=CITY_PALETTE[city])
    axes[0].set_title("Area (sq.ft.) vs Raw Asking Price (Cr INR)")
    axes[0].set_xlabel("area_sqft")
    axes[0].set_ylabel("Asking Price (Cr INR)")
    axes[0].set_xlim(0, 12000)
    axes[0].legend()
    axes[1].set_title("log1p(Area) vs log1p(Asking Price)")
    axes[1].set_xlabel("log1p(area_sqft)")
    axes[1].set_ylabel("log1p(amount_inr)")
    axes[1].legend()
    fig.suptitle("Relationship Between Area and Asking Price (Note: area_sqft capped visually at 12k in left panel)", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "03_area_vs_price.png")
    plt.close(fig)

    # Plot 4: Area type comparison (carpet vs super)
    df_eda = df.assign(eda_ppsf=eda_ppsf)
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    sns.boxplot(data=df_eda[df_eda["area_sqft"] <= 6000], x="city", y="area_sqft", hue="area_type", order=CITY_ORDER, ax=axes[0])
    axes[0].set_title("Area (sq.ft.) by City & Area Type (≤6,000 sq.ft.)")
    axes[0].set_ylabel("area_sqft")
    sns.boxplot(data=df_eda[df_eda["eda_ppsf"] <= 60000], x="city", y="eda_ppsf", hue="area_type", order=CITY_ORDER, ax=axes[1])
    axes[1].set_title("EDA-Only Price/sq.ft. by City & Area Type (≤₹60k/sqft)")
    axes[1].set_ylabel("INR / sq.ft. (EDA only)")
    fig.suptitle("Carpet vs Super Area Differences Across Cities", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "04_area_type_comparison.png")
    plt.close(fig)

    # Phase 5: Property Characteristics
    print("\n=== PHASE 5: PROPERTY CHARACTERISTICS (MEDIAN ASKING PRICE) ===")
    for col in ["furnishing", "transaction", "ownership", "property_type", "facing"]:
        g = df.groupby(col)["amount_inr"].agg(["count", "median"]).sort_values("count", ascending=False)
        print(f"\n-- {col} --")
        print(g.to_string())

    # Plot 5: Property characteristics
    fig, axes = plt.subplots(2, 2, figsize=(14, 9))
    sns.boxplot(data=df[df["bhk"].between(0.5, 6)], x="bhk", y="log1p_amount_inr", ax=axes[0, 0], color="#60A5FA")
    axes[0, 0].set_title("BHK vs log1p(Asking Price)")
    sns.boxplot(data=df[df["bathroom_num"].between(1, 6)], x="bathroom_num", y="log1p_amount_inr", ax=axes[0, 1], color="#34D399")
    axes[0, 1].set_title("Bathrooms vs log1p(Asking Price)")
    sns.boxplot(data=df, x="furnishing", y="log1p_amount_inr", ax=axes[1, 0], color="#FBBF24")
    axes[1, 0].set_title("Furnishing vs log1p(Asking Price)")
    sns.boxplot(data=df, x="transaction", y="log1p_amount_inr", ax=axes[1, 1], color="#F87171")
    axes[1, 1].set_title("Transaction Type vs log1p(Asking Price)")
    fig.suptitle("Property Characteristics vs log1p(Asking Price) (Associations, Not Causation)", fontweight="bold", y=1.01)
    fig.savefig(PLOT_DIR / "05_property_characteristics.png")
    plt.close(fig)

    # Plot 6: Floor, parking, ownership, overlooking
    fig, axes = plt.subplots(2, 2, figsize=(14, 9))
    axes[0, 0].scatter(df["floor_ratio"], df["log1p_amount_inr"], alpha=0.2, s=10, color="#2563EB")
    axes[0, 0].set_title("Floor Ratio vs log1p(Asking Price)")
    axes[0, 0].set_xlabel("floor_ratio (floor_num / total_floors)")
    sns.boxplot(data=df[df["parking_covered"].between(0, 5)], x="parking_covered", y="log1p_amount_inr", ax=axes[0, 1], color="#10B981")
    axes[0, 1].set_title("Covered Parking Count vs log1p(Asking Price)")
    sns.boxplot(data=df, x="ownership", y="log1p_amount_inr", ax=axes[1, 0], color="#A78BFA")
    axes[1, 0].set_title("Ownership vs log1p(Asking Price)")
    axes[1, 0].tick_params(axis="x", rotation=15)
    ov_df = pd.DataFrame({
        "Feature": ["Garden/Park", "Pool", "Main Road"],
        "No (0)": [df.loc[df[c] == 0, "amount_inr"].median() / 1e5 for c in ["overlooking_park", "overlooking_pool", "overlooking_main_road"]],
        "Yes (1)": [df.loc[df[c] == 1, "amount_inr"].median() / 1e5 for c in ["overlooking_park", "overlooking_pool", "overlooking_main_road"]],
    }).set_index("Feature")
    ov_df.plot(kind="bar", ax=axes[1, 1], color=["#94A3B8", "#0EA5E9"])
    axes[1, 1].set_title("Overlooking Flags vs Median Asking Price (Lac INR)")
    axes[1, 1].set_ylabel("Median Price (Lac INR)")
    axes[1, 1].tick_params(axis="x", rotation=0)
    fig.suptitle("Floor, Parking, Ownership & Overlooking Associations", fontweight="bold", y=1.01)
    fig.savefig(PLOT_DIR / "06_floor_and_parking.png")
    plt.close(fig)

    # Phase 6: Missingness Analysis
    print("\n=== PHASE 6: MISSINGNESS & ANOMALIES ===")
    miss_rows = []
    for col in df.columns:
        row = {
            "column": col,
            "dtype": str(df[col].dtype),
            "overall_missing_count": int(df[col].isna().sum()),
            "overall_missing_pct": round(df[col].isna().mean() * 100, 2),
        }
        if col in cat_cols:
            unk_n = int((df[col].astype(str) == "Unknown").sum())
            row["unknown_category_count"] = unk_n
            row["unknown_category_pct"] = round(unk_n / len(df) * 100, 2)
        else:
            row["unknown_category_count"] = 0
            row["unknown_category_pct"] = 0.0
        for city in CITY_ORDER:
            sub = df[df["city"] == city]
            row[f"{city.lower()}_missing_pct"] = round(sub[col].isna().mean() * 100, 2)
        miss_rows.append(row)
    miss_df = pd.DataFrame(miss_rows).sort_values("overall_missing_pct", ascending=False)
    miss_df.to_csv(EDA_DIR / "missingness_analysis.csv", index=False)
    print(miss_df[miss_df["overall_missing_pct"] > 0][["column", "overall_missing_pct", "bangalore_missing_pct", "pune_missing_pct", "mumbai_missing_pct", "nagpur_missing_pct"]].to_string(index=False))

    # Plot 8: Missingness heatmap by city
    heat_cols = [c for c in df.columns if df[c].isna().sum() > 0]
    heat_data = pd.DataFrame({
        city: df[df["city"] == city][heat_cols].isna().mean() * 100
        for city in CITY_ORDER
    })
    fig, ax = plt.subplots(figsize=(9, max(4, len(heat_cols) * 0.55)))
    sns.heatmap(heat_data, annot=True, fmt=".1f", cmap="YlOrRd", ax=ax, cbar_kws={"label": "Missing %"})
    ax.set_title("Numeric Missingness (%) by Feature and City", fontweight="bold")
    fig.savefig(PLOT_DIR / "08_missingness_heatmap.png")
    plt.close(fig)

    # Phase 7: Feature Summary & Correlation Analysis
    print("\n=== PHASE 7: FEATURE CORRELATIONS & SUMMARY ===")
    feat_rows = []
    for col in df.columns:
        s = df[col]
        is_num = col in num_cols
        entry = {
            "feature": col,
            "kind": "numeric" if is_num else "categorical",
            "dtype": str(s.dtype),
            "non_null": int(s.notna().sum()),
            "missing_pct": round(s.isna().mean() * 100, 2),
            "nunique": int(s.nunique(dropna=True)),
        }
        if is_num:
            entry["mean"] = round(float(s.mean()), 4)
            entry["median"] = round(float(s.median()), 4)
            entry["std"] = round(float(s.std()), 4)
            entry["min"] = round(float(s.min()), 4)
            entry["max"] = round(float(s.max()), 4)
            entry["pearson_r_log_target"] = round(float(s.corr(df["log1p_amount_inr"], method="pearson")), 4)
            entry["spearman_r_log_target"] = round(float(s.corr(df["log1p_amount_inr"], method="spearman")), 4)
        else:
            top_v = s.value_counts(dropna=True).index[0] if s.notna().any() else None
            top_p = round(float(s.value_counts(dropna=True, normalize=True).iloc[0] * 100), 2) if s.notna().any() else 0.0
            entry.update({
                "mean": None, "median": None, "std": None, "min": None, "max": None,
                "pearson_r_log_target": None, "spearman_r_log_target": None,
                "top_category": top_v, "top_category_pct": top_p,
            })
        feat_rows.append(entry)
    feat_df = pd.DataFrame(feat_rows)
    feat_df.to_csv(EDA_DIR / "feature_summary.csv", index=False)

    corr_cols = [c for c in num_cols if c != "amount_inr"]
    pearson_corr = df[corr_cols].corr(method="pearson")
    spearman_corr = df[corr_cols].corr(method="spearman")

    print("Top Spearman correlations with log1p_amount_inr:")
    print(spearman_corr["log1p_amount_inr"].sort_values(ascending=False).round(3).to_string())

    print("\nHigh collinearity pairs (|Spearman| >= 0.70):")
    for i, c1 in enumerate(corr_cols):
        for c2 in corr_cols[i + 1 :]:
            val = spearman_corr.loc[c1, c2]
            if abs(val) >= 0.70:
                print(f"  {c1} <-> {c2}: r_s = {val:.3f}")

    # Plot 7: Correlation heatmap
    fig, axes = plt.subplots(1, 2, figsize=(16, 6.5))
    sns.heatmap(pearson_corr, annot=True, fmt=".2f", cmap="coolwarm", center=0, vmin=-1, vmax=1, ax=axes[0], annot_kws={"size": 7})
    axes[0].set_title("Pearson Correlation (Numeric Features)")
    sns.heatmap(spearman_corr, annot=True, fmt=".2f", cmap="coolwarm", center=0, vmin=-1, vmax=1, ax=axes[1], annot_kws={"size": 7})
    axes[1].set_title("Spearman Rank Correlation (Numeric Features)")
    fig.suptitle("EstateIQ Numerical Feature Correlation Matrices", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "07_correlation_heatmap.png")
    plt.close(fig)

    # Check extreme price properties & parking_invalid_flag relationship
    print("\n=== EXTREME PRICE (>10 Cr) BY CITY ===")
    print(eligible_audit[eligible_audit["is_extreme_price_flag"] == 1]["city"].value_counts().to_dict())
    print("\n=== PARKING INVALID FLAG STATS ===")
    print(df.groupby("parking_invalid_flag")["amount_inr"].agg(["count", "median"]).to_string())
    print("\n=== AREA > 10,000 SQFT COUNT ===")
    print(eligible_audit[eligible_audit["area_sqft"] > 10000][["city", "bhk", "area_sqft", "area_type", "amount_inr"]].head(10).to_string(index=False))

    print("\n=== EDA SCRIPT COMPLETE ===")
    print(f"Plots saved: {len(list(PLOT_DIR.glob('*.png')))}")


if __name__ == "__main__":
    run_eda()
