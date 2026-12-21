"""EstateIQ - Task 06: Explainable AI (SHAP) & Group-Aware Split Conformal Intervals.

Does NOT modify models/final/estateiq_v1_model.joblib or any raw/cleaned data.
Saves a separate conformal-calibrated model to models/estateiq_v1_conformal_model.joblib.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import shap
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import extrapolation as ext  # noqa: E402
import train_baseline as tb  # noqa: E402

XAI_DIR = ROOT / "reports" / "explainability"
XAI_PLOT_DIR = XAI_DIR / "plots"
UNC_DIR = ROOT / "reports" / "uncertainty"
UNC_PLOT_DIR = UNC_DIR / "plots"

LOCKED_MODEL_PATH = ROOT / "models" / "final" / "estateiq_v1_model.joblib"
LOCKED_META_PATH = ROOT / "models" / "final" / "model_metadata.json"
CONFORMAL_MODEL_PATH = ROOT / "models" / "estateiq_v1_conformal_model.joblib"
CONFORMAL_META_PATH = ROOT / "models" / "estateiq_v1_conformal_metadata.json"

CITY_ORDER = ["Bangalore", "Pune", "Mumbai", "Nagpur"]
RANDOM_STATE = 42
NOMINAL_LEVELS = [0.80, 0.90, 0.95]
N_BOOTSTRAP = 1000

CORE_NUM = tb.CORE_NUM_FEATURES
CORE_BIN = tb.CORE_BIN_FEATURES
CORE_CAT = tb.CORE_CAT_FEATURES
FEAT_COLS = CORE_NUM + CORE_BIN + CORE_CAT

sns.set_theme(style="whitegrid", context="notebook")
plt.rcParams["figure.dpi"] = 140
plt.rcParams["savefig.bbox"] = "tight"


def map_transformed_to_original(col_name: str) -> str:
    """Map ColumnTransformer output feature name back to original input feature."""
    # Examples:
    #   num__area_sqft -> area_sqft
    #   num__missingindicator_balcony_num -> balcony_num
    #   bin__overlooking_park -> overlooking_park
    #   cat__city_Mumbai -> city
    if col_name.startswith("num__missingindicator_"):
        return col_name[len("num__missingindicator_") :]
    if col_name.startswith("num__"):
        return col_name[len("num__") :]
    if col_name.startswith("bin__"):
        return col_name[len("bin__") :]
    if col_name.startswith("cat__"):
        rest = col_name[len("cat__") :]
        for cat in sorted(CORE_CAT, key=len, reverse=True):
            if rest.startswith(cat + "_"):
                return cat
        return rest
    return col_name


def finite_sample_quantile(scores: np.ndarray, nominal_coverage: float) -> float:
    """Finite-sample corrected conformal quantile: ceil((n + 1) * q) / n."""
    s = np.sort(np.asarray(scores, dtype=float))
    n = len(s)
    k = math.ceil((n + 1) * nominal_coverage)
    k = min(max(k, 1), n)
    return float(s[k - 1])


def group_bootstrap_coverage_ci(
    covered: np.ndarray,
    group_ids: np.ndarray,
    n_boot: int = N_BOOTSTRAP,
    seed: int = RANDOM_STATE,
) -> Tuple[float, float]:
    rng = np.random.default_rng(seed)
    unique_g = np.unique(group_ids)
    g_to_idx = {int(g): np.where(group_ids == g)[0] for g in unique_g}
    n_g = len(unique_g)
    cov_samples = np.empty(n_boot, dtype=float)
    for b in range(n_boot):
        drawn = rng.choice(unique_g, size=n_g, replace=True)
        idx = np.concatenate([g_to_idx[int(g)] for g in drawn])
        cov_samples[b] = np.mean(covered[idx]) * 100.0
    return float(np.percentile(cov_samples, 2.5)), float(np.percentile(cov_samples, 97.5))


def run_shap_analysis(df_dev: pd.DataFrame) -> dict:
    XAI_DIR.mkdir(parents=True, exist_ok=True)
    XAI_PLOT_DIR.mkdir(parents=True, exist_ok=True)

    pipe = joblib.load(LOCKED_MODEL_PATH)
    pre = pipe.named_steps["pre"]
    est = pipe.named_steps["model"]

    # Sample reproducible city-representative explanation set from DEV ONLY
    rng = np.random.default_rng(RANDOM_STATE)
    explain_idx = []
    for city in CITY_ORDER:
        c_idx = df_dev.index[df_dev["city"] == city].to_numpy()
        take = min(len(c_idx), max(120, int(round(len(c_idx) / len(df_dev) * 1000))))
        explain_idx.extend(rng.choice(c_idx, size=take, replace=False).tolist())
    explain_df = df_dev.loc[sorted(explain_idx)].reset_index(drop=True)

    X_trans = pre.transform(explain_df[FEAT_COLS])
    feat_names = list(pre.get_feature_names_out())
    orig_groups = [map_transformed_to_original(fn) for fn in feat_names]
    assert set(orig_groups).issubset(set(FEAT_COLS)), f"Unexpected feature group: {set(orig_groups) - set(FEAT_COLS)}"

    # Verify TreeExplainer support and additivity strictly
    explainer_method = "TreeExplainer"
    try:
        explainer = shap.TreeExplainer(est)
        shap_vals = explainer.shap_values(X_trans)
        base_val = float(np.ravel(explainer.expected_value)[0])
        preds_est = est.predict(X_trans)
        max_add_err = float(np.max(np.abs(base_val + shap_vals.sum(axis=1) - preds_est)))
        if max_add_err > 1e-3:
            raise ValueError(f"TreeExplainer additivity error too large: {max_add_err}")
    except Exception as exc:
        explainer_method = f"PermutationExplainer (fallback: {exc})"
        bg_idx = rng.choice(len(X_trans), size=min(100, len(X_trans)), replace=False)
        explainer = shap.Explainer(est.predict, X_trans[bg_idx])
        sv = explainer(X_trans[:250])
        shap_vals = sv.values
        base_val = float(np.ravel(sv.base_values)[0])
        explain_df = explain_df.iloc[:250].reset_index(drop=True)
        X_trans = X_trans[:250]
        preds_est = est.predict(X_trans)
        max_add_err = float(np.max(np.abs(base_val + shap_vals.sum(axis=1) - preds_est)))

    # Verify prediction identity against full pipeline
    preds_pipe = pipe.predict(explain_df[FEAT_COLS])
    max_pipe_diff = float(np.max(np.abs(preds_pipe - preds_est)))

    print(f"SHAP method: {explainer_method}")
    print(f"SHAP explained rows: {len(explain_df)} | Transformed features: {len(feat_names)}")
    print(f"Max additivity error: {max_add_err:.2e} | Max pipe-vs-est diff: {max_pipe_diff:.2e}")

    # 1. Encoded-feature global importance
    mean_abs_enc = np.mean(np.abs(shap_vals), axis=0)
    enc_df = pd.DataFrame({
        "transformed_feature": feat_names,
        "original_feature": orig_groups,
        "mean_abs_shap_log": mean_abs_enc,
        "mean_shap_log": np.mean(shap_vals, axis=0),
    }).sort_values("mean_abs_shap_log", ascending=False)
    enc_df.to_csv(XAI_DIR / "shap_feature_contributions.csv", index=False)

    # 2. Grouped original-feature global importance (sum SHAP within group per row, preserving additivity!)
    group_names = sorted(set(orig_groups))
    grouped_shap = np.zeros((len(explain_df), len(group_names)), dtype=float)
    for j, gname in enumerate(group_names):
        col_idx = [k for k, g in enumerate(orig_groups) if g == gname]
        grouped_shap[:, j] = shap_vals[:, col_idx].sum(axis=1)

    max_group_add_err = float(np.max(np.abs(base_val + grouped_shap.sum(axis=1) - preds_est)))
    print(f"Grouped SHAP max additivity error: {max_group_add_err:.2e}")

    global_df = pd.DataFrame({
        "feature": group_names,
        "mean_abs_shap_log": np.mean(np.abs(grouped_shap), axis=0),
        "std_shap_log": np.std(grouped_shap, axis=0),
        "mean_shap_log": np.mean(grouped_shap, axis=0),
    }).sort_values("mean_abs_shap_log", ascending=False)
    global_df["share_pct"] = (global_df["mean_abs_shap_log"] / global_df["mean_abs_shap_log"].sum() * 100.0).round(2)
    global_df.to_csv(XAI_DIR / "shap_global_summary.csv", index=False)

    # Global SHAP summary plot (beeswarm on top transformed features)
    X_trans_df = pd.DataFrame(X_trans, columns=feat_names)
    plt.figure(figsize=(10, 6))
    shap.summary_plot(shap_vals, X_trans_df, max_display=16, show=False)
    plt.title("EstateIQ Global SHAP Summary (log1p Asking Price Space)", fontweight="bold")
    plt.tight_layout()
    plt.savefig(XAI_PLOT_DIR / "global_shap_summary.png", dpi=140, bbox_inches="tight")
    plt.close()

    # Global grouped bar importance plot
    fig, ax = plt.subplots(figsize=(9, 5.5))
    top_g = global_df.sort_values("mean_abs_shap_log", ascending=True)
    ax.barh(top_g["feature"], top_g["mean_abs_shap_log"], color="#2563EB", alpha=0.88)
    ax.set_xlabel("Mean |SHAP Value| (log1p Asking Price Space)")
    ax.set_title("EstateIQ Grouped Global Feature Importance (16 Original Features)", fontweight="bold")
    fig.savefig(XAI_PLOT_DIR / "global_shap_importance.png")
    plt.close(fig)

    # Dependence plot for area_sqft colored by city
    area_idx = feat_names.index("num__area_sqft")
    fig, ax = plt.subplots(figsize=(9, 5))
    for city, col in [("Bangalore", "#2563EB"), ("Pune", "#059669"), ("Mumbai", "#DC2626"), ("Nagpur", "#D97706")]:
        cm = (explain_df["city"] == city).to_numpy()
        ax.scatter(explain_df.loc[cm, "area_sqft"], shap_vals[cm, area_idx], s=14, alpha=0.5, label=city, color=col)
    ax.set_xlim(0, 6000)
    ax.axhline(0, color="gray", linestyle="--", lw=1)
    ax.set_xlabel("area_sqft (visually capped at 6,000)")
    ax.set_ylabel("SHAP Contribution (log1p space)")
    ax.set_title("SHAP Dependence: area_sqft Colored by City", fontweight="bold")
    ax.legend()
    fig.savefig(XAI_PLOT_DIR / "dependence_area_sqft.png")
    plt.close(fig)

    # Local waterfall plots & examples (1 representative median-price dev property per city)
    local_rows = []
    for city in CITY_ORDER:
        sub = explain_df[explain_df["city"] == city]
        med_p = sub["amount_inr"].median()
        idx = int((sub["amount_inr"] - med_p).abs().idxmin())
        row = explain_df.iloc[idx]
        g_contrib = grouped_shap[idx]
        pred_log = float(preds_pipe[idx])
        order_pos = np.argsort(g_contrib)[::-1]
        order_neg = np.argsort(g_contrib)
        top_pos = "; ".join([f"{group_names[k]} ({g_contrib[k]:+.3f})" for k in order_pos[:3] if g_contrib[k] > 0])
        top_neg = "; ".join([f"{group_names[k]} ({g_contrib[k]:+.3f})" for k in order_neg[:3] if g_contrib[k] < 0])
        local_rows.append({
            "city": city,
            "actual_amount_inr": float(row["amount_inr"]),
            "pred_amount_inr": float(np.expm1(pred_log)),
            "base_value_log": round(base_val, 4),
            "pred_log": round(pred_log, 4),
            "sum_grouped_shap": round(float(g_contrib.sum()), 4),
            "additivity_error": round(abs(base_val + float(g_contrib.sum()) - pred_log), 6),
            "area_sqft": float(row["area_sqft"]),
            "area_type": str(row["area_type"]),
            "bhk": float(row["bhk"]) if pd.notna(row["bhk"]) else np.nan,
            "bathroom_num": float(row["bathroom_num"]) if pd.notna(row["bathroom_num"]) else np.nan,
            "top_positive_contributors": top_pos,
            "top_negative_contributors": top_neg,
        })

        # Waterfall plot using grouped features (additive & super clean to read!)
        exp_obj = shap.Explanation(
            values=g_contrib,
            base_values=base_val,
            data=[row[g] for g in group_names],
            feature_names=group_names,
        )
        plt.figure(figsize=(9, 5.5))
        shap.plots.waterfall(exp_obj, max_display=12, show=False)
        plt.title(
            f"Local SHAP Waterfall — {city} (Pred ₹{np.expm1(pred_log)/1e5:.1f}L | Actual ₹{row['amount_inr']/1e5:.1f}L)",
            fontweight="bold",
        )
        plt.tight_layout()
        plt.savefig(XAI_PLOT_DIR / f"waterfall_{city.lower()}.png", dpi=140, bbox_inches="tight")
        plt.close()

    pd.DataFrame(local_rows).to_csv(XAI_DIR / "local_explanation_examples.csv", index=False)

    return {
        "explainer_method": explainer_method,
        "base_value_log": base_val,
        "max_additivity_error": max_add_err,
        "max_group_additivity_error": max_group_add_err,
        "max_pipe_est_diff": max_pipe_diff,
        "n_explained": len(explain_df),
        "top_5_features": global_df.head(5)[["feature", "mean_abs_shap_log", "share_pct"]].to_dict(orient="records"),
    }


def run_conformal_calibration(df: pd.DataFrame, manifest: pd.DataFrame, locked_meta: dict) -> dict:
    UNC_DIR.mkdir(parents=True, exist_ok=True)
    UNC_PLOT_DIR.mkdir(parents=True, exist_ok=True)

    dev_mask = (manifest["partition"] == "dev").to_numpy()
    test_mask = (manifest["partition"] == "test").to_numpy()

    df_dev = df.iloc[dev_mask].copy().reset_index(drop=True)
    dev_groups = manifest.loc[dev_mask, "group_id"].to_numpy()

    # Composite stratification label for fit/calibration split inside DEV ONLY
    strat_labels = pd.Series(index=df_dev.index, dtype=str)
    for city in CITY_ORDER:
        m = df_dev["city"] == city
        n_bins = 2 if city == "Nagpur" else 4
        bins = pd.qcut(df_dev.loc[m, tb.TARGET_COL], q=n_bins, labels=False, duplicates="drop")
        strat_labels.loc[m] = city + "_q" + bins.astype(str)

    sgkf = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    fit_rel, cal_rel = next(sgkf.split(df_dev, strat_labels.to_numpy(), groups=dev_groups))

    fit_g = set(dev_groups[fit_rel])
    cal_g = set(dev_groups[cal_rel])
    test_g = set(manifest.loc[test_mask, "group_id"])
    assert fit_g.isdisjoint(cal_g), "Fit/cal groups overlap!"
    assert fit_g.isdisjoint(test_g), "Fit/test groups overlap!"
    assert cal_g.isdisjoint(test_g), "Cal/test groups overlap!"

    df_fit = df_dev.iloc[fit_rel].copy().reset_index(drop=True)
    df_cal = df_dev.iloc[cal_rel].copy().reset_index(drop=True)
    cal_groups = dev_groups[cal_rel]

    # Train SEPARATE conformal model using exact locked HGB_02 hyperparameters
    hgb_params = dict(locked_meta["hyperparameters"])
    conf_pipe = Pipeline([
        ("pre", tb.make_preprocessor(CORE_NUM, CORE_BIN, CORE_CAT, scale_numeric=False)),
        ("model", HistGradientBoostingRegressor(**hgb_params, random_state=RANDOM_STATE)),
    ])
    conf_pipe.fit(df_fit[FEAT_COLS], df_fit[tb.TARGET_COL].to_numpy())
    joblib.dump(conf_pipe, CONFORMAL_MODEL_PATH)

    # Calibration residuals (row-level & group-max)
    cal_pred = conf_pipe.predict(df_cal[FEAT_COLS])
    cal_true = df_cal[tb.TARGET_COL].to_numpy()
    cal_abs_resid = np.abs(cal_true - cal_pred)

    cal_scores_df = pd.DataFrame({
        "group_id": cal_groups,
        "city": df_cal["city"],
        "actual_log": cal_true,
        "pred_log": cal_pred,
        "abs_log_resid": cal_abs_resid,
    })
    cal_scores_df.to_csv(UNC_DIR / "calibration_scores.csv", index=False)

    # Group-level aggregation (MAX residual per group for conservative cluster-aware exchangeability)
    group_max_scores = cal_scores_df.groupby("group_id")["abs_log_resid"].max().to_numpy()
    row_scores = cal_abs_resid

    quantiles_group = {f"{int(lvl*100)}": finite_sample_quantile(group_max_scores, lvl) for lvl in NOMINAL_LEVELS}
    quantiles_row = {f"{int(lvl*100)}": finite_sample_quantile(row_scores, lvl) for lvl in NOMINAL_LEVELS}

    print("\n=== GROUP-AWARE SPLIT CONFORMAL CALIBRATION (LOCKED BEFORE TEST) ===")
    print(f"Fit rows: {len(df_fit):,} ({len(fit_g):,} groups) | Cal rows: {len(df_cal):,} ({len(cal_g):,} groups)")
    print(f"City counts in cal: {df_cal['city'].value_counts().reindex(CITY_ORDER).to_dict()}")
    print(f"Group-max quantiles (LOCKED): {quantiles_group}")
    print(f"Row-level quantiles (ref)   : {quantiles_row}")

    # Fit extrapolation reference profile on fit subset
    ref_profile = ext.fit_reference_profile(df_fit, CORE_NUM, CORE_CAT)

    conf_meta = {
        "model_name": "HistGradientBoostingRegressor (Split Conformal Candidate)",
        "model_version": "1.0.0-conformal",
        "lineage": "Separate fit on 80% group-aware subset of Task 04 dev partition; original models/final/estateiq_v1_model.joblib untouched.",
        "hyperparameters": hgb_params,
        "calibration_method": "group_aware_split_conformal_max_residual",
        "conformity_score": "max(|actual_log - pred_log|) per near-duplicate group",
        "prediction_scale": "log1p_amount_inr (inverted via np.expm1, lower bound clamped >= 0)",
        "fit_rows": int(len(df_fit)),
        "fit_groups": int(len(fit_g)),
        "cal_rows": int(len(df_cal)),
        "cal_groups": int(len(cal_g)),
        "cal_city_counts": {c: int((df_cal["city"] == c).sum()) for c in CITY_ORDER},
        "nominal_coverage_levels": NOMINAL_LEVELS,
        "quantiles_log_group_max": quantiles_group,
        "quantiles_log_row_ref": quantiles_row,
        "shap_version": shap.__version__,
        "sklearn_version": sklearn.__version__,
        "extrapolation_profile": ref_profile,
    }
    with open(CONFORMAL_META_PATH, "w", encoding="utf-8") as f:
        json.dump(conf_meta, f, indent=2)

    # PHASE 9: SINGLE INDEPENDENT TEST EVALUATION (LOCKED QUANTILES!)
    print("\n=== PHASE 9: INDEPENDENT TEST INTERVAL EVALUATION (n=1,266) ===")
    df_test = df.iloc[test_mask].copy().reset_index(drop=True)
    test_groups = manifest.loc[test_mask, "group_id"].to_numpy()
    y_test_log = df_test[tb.TARGET_COL].to_numpy()
    y_test_inr = np.expm1(y_test_log)
    pred_test_log = conf_pipe.predict(df_test[FEAT_COLS])
    pred_test_inr = np.expm1(pred_test_log)

    metric_rows = []
    city_cov_rows = []
    for lvl in NOMINAL_LEVELS:
        key = f"{int(lvl*100)}"
        q = quantiles_group[key]
        lo_log = pred_test_log - q
        hi_log = pred_test_log + q
        lo_inr = np.maximum(np.expm1(lo_log), 0.0)
        hi_inr = np.expm1(hi_log)
        covered = (y_test_log >= lo_log) & (y_test_log <= hi_log)
        width_inr = hi_inr - lo_inr
        rel_width_pct = width_inr / np.maximum(pred_test_inr, 1.0) * 100.0
        ci_lo, ci_hi = group_bootstrap_coverage_ci(covered, test_groups)

        metric_rows.append({
            "nominal_coverage_pct": int(lvl * 100),
            "quantile_log": round(q, 4),
            "empirical_coverage_pct": round(float(covered.mean() * 100.0), 2),
            "coverage_ci95_low": round(ci_lo, 2),
            "coverage_ci95_high": round(ci_hi, 2),
            "mean_width_inr": round(float(width_inr.mean()), 0),
            "median_width_inr": round(float(np.median(width_inr)), 0),
            "mean_rel_width_pct": round(float(rel_width_pct.mean()), 2),
            "n_test_obs": int(len(df_test)),
        })
        print(
            f"  Nominal {int(lvl*100)}% (q={q:.4f}) -> Empirical: {covered.mean()*100:.2f}% "
            f"95% CI [{ci_lo:.2f}%, {ci_hi:.2f}%] | MedWidth=₹{np.median(width_inr)/1e5:.1f}L"
        )

        for city in CITY_ORDER:
            cm = (df_test["city"] == city).to_numpy()
            c_ci_lo, c_ci_hi = group_bootstrap_coverage_ci(covered[cm], test_groups[cm])
            city_cov_rows.append({
                "nominal_coverage_pct": int(lvl * 100),
                "city": city,
                "n_test_obs": int(cm.sum()),
                "empirical_coverage_pct": round(float(covered[cm].mean() * 100.0), 2),
                "coverage_ci95_low": round(c_ci_lo, 2),
                "coverage_ci95_high": round(c_ci_hi, 2),
                "median_width_inr": round(float(np.median(width_inr[cm])), 0),
                "mean_rel_width_pct": round(float(rel_width_pct[cm].mean()), 2),
            })

    metrics_df = pd.DataFrame(metric_rows)
    city_cov_df = pd.DataFrame(city_cov_rows)
    metrics_df.to_csv(UNC_DIR / "prediction_interval_metrics.csv", index=False)
    city_cov_df.to_csv(UNC_DIR / "city_wise_interval_coverage.csv", index=False)

    # Plots
    # 1. City-wise coverage at 90% nominal
    c90 = city_cov_df[city_cov_df["nominal_coverage_pct"] == 90]
    fig, ax = plt.subplots(figsize=(8.5, 4.8))
    x = np.arange(len(CITY_ORDER))
    vals = c90["empirical_coverage_pct"].to_numpy()
    err_lo = vals - c90["coverage_ci95_low"].to_numpy()
    err_hi = c90["coverage_ci95_high"].to_numpy() - vals
    ax.bar(x, vals, yerr=[err_lo, err_hi], capsize=6, color=["#2563EB", "#059669", "#DC2626", "#D97706"], alpha=0.88)
    ax.axhline(90.0, color="black", linestyle="--", lw=1.4, label="Nominal 90%")
    ax.set_xticks(x)
    ax.set_xticklabels([f"{c}\n(n={int(n)})" for c, n in zip(c90["city"], c90["n_test_obs"])])
    ax.set_ylim(50, 105)
    ax.set_ylabel("Empirical Test Coverage (%)")
    ax.set_title("90% Group-Aware Conformal Coverage by City (Test Set)", fontweight="bold")
    ax.legend()
    fig.savefig(UNC_PLOT_DIR / "01_interval_coverage_by_city.png")
    plt.close(fig)

    # 2. Sample 40 ordered test predictions with 90% interval
    q90 = quantiles_group["90"]
    lo90 = np.maximum(np.expm1(pred_test_log - q90), 0.0) / 1e5
    hi90 = np.expm1(pred_test_log + q90) / 1e5
    mid90 = pred_test_inr / 1e5
    act90 = y_test_inr / 1e5
    rng = np.random.default_rng(RANDOM_STATE)
    samp = rng.choice(len(df_test), size=40, replace=False)
    samp = samp[np.argsort(mid90[samp])]
    fig, ax = plt.subplots(figsize=(11, 5))
    xs = np.arange(len(samp))
    ax.fill_between(xs, lo90[samp], hi90[samp], color="#93C5FD", alpha=0.5, label="90% Conformal Interval")
    ax.plot(xs, mid90[samp], color="#1D4ED8", lw=1.5, label="Predicted Asking Price")
    ax.scatter(xs, act90[samp], color="#DC2626", s=22, zorder=4, label="Actual Asking Price")
    ax.set_yscale("log")
    ax.set_ylabel("Asking Price (Lac INR, log scale)")
    ax.set_xlabel("Randomly Sampled Test Properties (Sorted by Prediction)")
    ax.set_title("EstateIQ 90% Conformal Prediction Intervals (40 Test Samples)", fontweight="bold")
    ax.legend()
    fig.savefig(UNC_PLOT_DIR / "02_test_prediction_intervals_sample.png")
    plt.close(fig)

    return {"metrics": metric_rows, "quantiles_group": quantiles_group, "fit_rows": len(df_fit), "cal_rows": len(df_cal)}


def main() -> None:
    df = pd.read_csv(tb.TRAIN_PATH)
    manifest = pd.read_csv(tb.REPORT_DIR / "split_manifest.csv")
    with open(LOCKED_META_PATH, encoding="utf-8") as f:
        locked_meta = json.load(f)

    dev_mask = (manifest["partition"] == "dev").to_numpy()
    df_dev = df.iloc[dev_mask].copy().reset_index(drop=True)

    shap_info = run_shap_analysis(df_dev)
    conf_info = run_conformal_calibration(df, manifest, locked_meta)
    print("\n=== TASK 06 PIPELINE COMPLETE ===")
    print("SHAP top 5:", shap_info["top_5_features"])


if __name__ == "__main__":
    main()
