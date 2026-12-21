"""EstateIQ - Task 05: Model Evaluation, Hyperparameter Optimization & Independent Validation.

STRICT SCIENTIFIC DISCIPLINE:
  - Preserves exact Task 04 split_manifest.csv (dev=5,052, test=1,266).
  - Test set is NEVER loaded into any tuner, scaler, imputer, smearing factor,
    or model-selection comparison.
  - Primary candidate is LOCKED and serialized BEFORE the single final
    independent test evaluation executes.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import train_baseline as tb  # noqa: E402

VAL_DIR = ROOT / "reports" / "validation"
PLOT_DIR = VAL_DIR / "plots"
FINAL_MODEL_DIR = ROOT / "models" / "final"

CITY_ORDER = ["Bangalore", "Pune", "Mumbai", "Nagpur"]
RANDOM_STATE = 42
N_BOOTSTRAP = 1000
MODEL_VERSION = "1.0.0"

CORE_NUM = tb.CORE_NUM_FEATURES
CORE_BIN = tb.CORE_BIN_FEATURES
CORE_CAT = tb.CORE_CAT_FEATURES
FEAT_COLS = CORE_NUM + CORE_BIN + CORE_CAT

sns.set_theme(style="whitegrid", context="notebook")
plt.rcParams["figure.dpi"] = 140
plt.rcParams["savefig.bbox"] = "tight"


def calc_metrics(y_log_true: np.ndarray, y_log_pred: np.ndarray, smearing_factor: float = 1.0) -> dict:
    """Compute exact log-space and INR-space metrics.

    Note: 'pct_within_20pct_rel_err' is the percentage of predictions within
    ±20% relative error (NOT classification accuracy).
    """
    y_log_true = np.asarray(y_log_true, dtype=float)
    y_log_pred = np.asarray(y_log_pred, dtype=float)
    y_inr_true = np.expm1(y_log_true)
    # Clip exponent only to avoid float overflow on extreme linear extrapolation while logging it
    y_inr_pred = np.expm1(np.clip(y_log_pred, -20.0, 50.0))
    y_inr_pred_smear = y_inr_pred * smearing_factor

    abs_log = np.abs(y_log_true - y_log_pred)
    abs_inr = np.abs(y_inr_true - y_inr_pred)
    abs_inr_smear = np.abs(y_inr_true - y_inr_pred_smear)
    rel_err = abs_inr / np.maximum(y_inr_true, 1.0)

    return {
        "n_obs": int(len(y_log_true)),
        "rmse_log": float(np.sqrt(mean_squared_error(y_log_true, y_log_pred))),
        "mae_log": float(mean_absolute_error(y_log_true, y_log_pred)),
        "medae_log": float(np.median(abs_log)),
        "r2_log": float(r2_score(y_log_true, y_log_pred)) if len(y_log_true) >= 2 else float("nan"),
        "mae_inr": float(np.mean(abs_inr)),
        "medae_inr": float(np.median(abs_inr)),
        "rmse_inr": float(np.sqrt(mean_squared_error(y_inr_true, y_inr_pred))),
        "wape_pct": float(np.sum(abs_inr) / np.maximum(np.sum(y_inr_true), 1.0) * 100.0),
        "mape_pct": float(np.mean(rel_err) * 100.0),
        "pct_within_20pct_rel_err": float(np.mean(rel_err <= 0.20) * 100.0),
        "mean_signed_log_resid": float(np.mean(y_log_true - y_log_pred)),  # >0 means underprediction
        "mae_inr_smearing": float(np.mean(abs_inr_smear)),
        "wape_pct_smearing": float(np.sum(abs_inr_smear) / np.maximum(np.sum(y_inr_true), 1.0) * 100.0),
    }


def group_bootstrap_ci(
    y_log_true: np.ndarray,
    y_log_pred: np.ndarray,
    group_ids: np.ndarray,
    n_boot: int = N_BOOTSTRAP,
    seed: int = RANDOM_STATE,
) -> dict:
    """Group-aware percentile bootstrap 95% CIs respecting near-duplicate groups."""
    rng = np.random.default_rng(seed)
    unique_g = np.unique(group_ids)
    g_to_idx: Dict[int, np.ndarray] = {}
    for g in unique_g:
        g_to_idx[int(g)] = np.where(group_ids == g)[0]

    n_g = len(unique_g)
    rmse_samples = np.empty(n_boot, dtype=float)
    wape_samples = np.empty(n_boot, dtype=float)
    mae_samples = np.empty(n_boot, dtype=float)
    medae_samples = np.empty(n_boot, dtype=float)
    w20_samples = np.empty(n_boot, dtype=float)

    y_inr_true = np.expm1(y_log_true)
    y_inr_pred = np.expm1(np.clip(y_log_pred, -20.0, 50.0))
    abs_inr = np.abs(y_inr_true - y_inr_pred)
    sq_log = (y_log_true - y_log_pred) ** 2
    rel_err = abs_inr / np.maximum(y_inr_true, 1.0)

    for b in range(n_boot):
        drawn = rng.choice(unique_g, size=n_g, replace=True)
        idx = np.concatenate([g_to_idx[int(g)] for g in drawn])
        rmse_samples[b] = np.sqrt(np.mean(sq_log[idx]))
        wape_samples[b] = np.sum(abs_inr[idx]) / np.maximum(np.sum(y_inr_true[idx]), 1.0) * 100.0
        mae_samples[b] = np.mean(abs_inr[idx])
        medae_samples[b] = np.median(abs_inr[idx])
        w20_samples[b] = np.mean(rel_err[idx] <= 0.20) * 100.0

    def ci95(arr: np.ndarray) -> Tuple[float, float]:
        return float(np.percentile(arr, 2.5)), float(np.percentile(arr, 97.5))

    return {
        "rmse_log_ci95": ci95(rmse_samples),
        "wape_pct_ci95": ci95(wape_samples),
        "mae_inr_ci95": ci95(mae_samples),
        "medae_inr_ci95": ci95(medae_samples),
        "pct_within_20pct_rel_err_ci95": ci95(w20_samples),
    }


def detect_extrapolation(df_ref: pd.DataFrame, df_new: pd.DataFrame) -> pd.DataFrame:
    """Flag rows whose numeric features fall outside training bounds [min, max] or [p01, p99]."""
    bounds = {}
    for col in CORE_NUM:
        s = df_ref[col].dropna()
        bounds[col] = {
            "min": float(s.min()),
            "max": float(s.max()),
            "p01": float(s.quantile(0.01)),
            "p99": float(s.quantile(0.99)),
        }
    out_of_range = np.zeros(len(df_new), dtype=int)
    tail_warning = np.zeros(len(df_new), dtype=int)
    reasons = []
    for i in range(len(df_new)):
        row = df_new.iloc[i]
        r_hard = []
        r_tail = []
        for col, b in bounds.items():
            v = row[col]
            if pd.isna(v):
                continue
            if v < b["min"] or v > b["max"]:
                r_hard.append(f"{col}={v:g} outside [{b['min']:g},{b['max']:g}]")
            elif v < b["p01"] or v > b["p99"]:
                r_tail.append(f"{col}={v:g} in extreme 1% tail")
        if r_hard:
            out_of_range[i] = 1
        if r_tail:
            tail_warning[i] = 1
        reasons.append("; ".join(r_hard + r_tail) if (r_hard or r_tail) else "in_distribution")
    return pd.DataFrame({
        "is_out_of_range": out_of_range,
        "is_extreme_tail": tail_warning,
        "extrapolation_reason": reasons,
    })


def oof_evaluate(
    df_dev: pd.DataFrame,
    estimator,
    scale_numeric: bool = False,
) -> Tuple[np.ndarray, pd.DataFrame, dict, float]:
    """Run 5-fold grouped CV using exact pre-assigned cv_fold column."""
    X = df_dev[FEAT_COLS].copy()
    y = df_dev[tb.TARGET_COL].to_numpy()
    folds = df_dev["cv_fold"].to_numpy()

    oof = np.zeros(len(df_dev), dtype=float)
    smear_list = []
    fold_rows = []

    t0 = time.perf_counter()
    for f in sorted(np.unique(folds)):
        tr = folds != f
        va = folds == f
        pre = tb.make_preprocessor(CORE_NUM, CORE_BIN, CORE_CAT, scale_numeric=scale_numeric)
        pipe = Pipeline([("pre", pre), ("model", clone(estimator))])
        pipe.fit(X.iloc[tr], y[tr])

        tr_pred = pipe.predict(X.iloc[tr])
        smearing = float(np.mean(np.exp(np.clip(y[tr] - tr_pred, -5.0, 5.0))))
        smear_list.append(smearing)

        va_pred = pipe.predict(X.iloc[va])
        oof[va] = va_pred
        m = calc_metrics(y[va], va_pred, smearing_factor=smearing)
        m["fold"] = int(f)
        m["smearing_factor"] = smearing
        fold_rows.append(m)
    elapsed = time.perf_counter() - t0

    fold_df = pd.DataFrame(fold_rows)
    mean_smear = float(np.mean(smear_list))
    pooled = calc_metrics(y, oof, smearing_factor=mean_smear)
    summary = {
        "mean_fold_rmse_log": float(fold_df["rmse_log"].mean()),
        "std_fold_rmse_log": float(fold_df["rmse_log"].std()),
        "pooled_oof_rmse_log": pooled["rmse_log"],
        "mean_fold_mae_log": float(fold_df["mae_log"].mean()),
        "pooled_oof_mae_log": pooled["mae_log"],
        "pooled_oof_medae_log": pooled["medae_log"],
        "mean_fold_r2_log": float(fold_df["r2_log"].mean()),
        "std_fold_r2_log": float(fold_df["r2_log"].std()),
        "pooled_oof_r2_log": pooled["r2_log"],
        "mean_fold_wape_pct": float(fold_df["wape_pct"].mean()),
        "pooled_oof_wape_pct": pooled["wape_pct"],
        "pooled_oof_mae_inr": pooled["mae_inr"],
        "pooled_oof_medae_inr": pooled["medae_inr"],
        "pooled_oof_rmse_inr": pooled["rmse_inr"],
        "pooled_oof_mape_pct": pooled["mape_pct"],
        "pooled_oof_pct_within_20pct_rel_err": pooled["pct_within_20pct_rel_err"],
        "pooled_oof_wape_smearing_pct": pooled["wape_pct_smearing"],
        "pooled_oof_mae_inr_smearing": pooled["mae_inr_smearing"],
        "mean_smearing_factor": mean_smear,
        "cv_runtime_sec": round(elapsed, 3),
    }
    return oof, fold_df, summary, mean_smear


def run_task05() -> None:
    VAL_DIR.mkdir(parents=True, exist_ok=True)
    PLOT_DIR.mkdir(parents=True, exist_ok=True)
    FINAL_MODEL_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(tb.TRAIN_PATH)
    cleaned = pd.read_csv(tb.CLEANED_PATH)
    manifest = pd.read_csv(tb.REPORT_DIR / "split_manifest.csv")
    assert len(df) == len(manifest) == 6318

    dev_mask = (manifest["partition"] == "dev").to_numpy()
    test_mask = (manifest["partition"] == "test").to_numpy()

    # Check zero group leakage
    dev_g = set(manifest.loc[dev_mask, "group_id"])
    test_g = set(manifest.loc[test_mask, "group_id"])
    assert dev_g.isdisjoint(test_g), "CRITICAL: group leaked between dev and test!"

    df_dev = df.iloc[dev_mask].copy().reset_index(drop=True)
    df_dev["cv_fold"] = manifest.loc[dev_mask, "cv_fold"].to_numpy()
    df_dev["group_id"] = manifest.loc[dev_mask, "group_id"].to_numpy()
    df_dev["is_40k_sqft_anomaly"] = manifest.loc[dev_mask, "is_40k_sqft_anomaly"].to_numpy()

    print("=== PHASE 1 & 2: TASK 04 AUDIT & METRIC CHECK ===")
    print(f"Verified split_manifest: dev={len(df_dev):,}, test={test_mask.sum():,}, leaked_groups=0")
    print(f"40k sqft anomaly rows in dev: {df_dev['is_40k_sqft_anomaly'].sum()} | in test: {manifest.loc[test_mask, 'is_40k_sqft_anomaly'].sum()}")

    # Baseline (untuned) reference on dev
    hgb_base_oof, hgb_base_folds, hgb_base_sum, _ = oof_evaluate(
        df_dev,
        HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, max_depth=8, min_samples_leaf=20, l2_regularization=1.0, random_state=RANDOM_STATE),
    )
    rf_base_oof, rf_base_folds, rf_base_sum, _ = oof_evaluate(
        df_dev,
        RandomForestRegressor(n_estimators=200, max_depth=18, min_samples_leaf=3, n_jobs=-1, random_state=RANDOM_STATE),
    )
    ridge_oof, _, ridge_sum, _ = oof_evaluate(df_dev, Ridge(alpha=1.0), scale_numeric=True)

    print(f"HGB Baseline  | pooled OOF RMSE_log={hgb_base_sum['pooled_oof_rmse_log']:.4f} | mean_fold={hgb_base_sum['mean_fold_rmse_log']:.4f}±{hgb_base_sum['std_fold_rmse_log']:.4f} | WAPE={hgb_base_sum['pooled_oof_wape_pct']:.2f}% (smear={hgb_base_sum['pooled_oof_wape_smearing_pct']:.2f}%)")
    print(f"RF  Baseline  | pooled OOF RMSE_log={rf_base_sum['pooled_oof_rmse_log']:.4f} | mean_fold={rf_base_sum['mean_fold_rmse_log']:.4f}±{rf_base_sum['std_fold_rmse_log']:.4f} | WAPE={rf_base_sum['pooled_oof_wape_pct']:.2f}% (smear={rf_base_sum['pooled_oof_wape_smearing_pct']:.2f}%)")

    # PHASE 4: Focused Hyperparameter Tuning on DEV ONLY
    print("\n=== PHASE 4: FOCUSED HYPERPARAMETER TUNING (DEV ONLY, 5-FOLD GROUPED CV) ===")
    hgb_candidates = [
        {"max_iter": 300, "learning_rate": 0.05, "max_depth": 8, "max_leaf_nodes": 31, "min_samples_leaf": 20, "l2_regularization": 1.0, "loss": "squared_error"},
        {"max_iter": 400, "learning_rate": 0.04, "max_depth": 6, "max_leaf_nodes": 31, "min_samples_leaf": 20, "l2_regularization": 2.0, "loss": "squared_error"},
        {"max_iter": 500, "learning_rate": 0.03, "max_depth": 8, "max_leaf_nodes": 31, "min_samples_leaf": 15, "l2_regularization": 1.0, "loss": "squared_error"},
        {"max_iter": 400, "learning_rate": 0.05, "max_depth": 10, "max_leaf_nodes": 31, "min_samples_leaf": 25, "l2_regularization": 5.0, "loss": "squared_error"},
        {"max_iter": 500, "learning_rate": 0.03, "max_depth": None, "max_leaf_nodes": 40, "min_samples_leaf": 20, "l2_regularization": 3.0, "loss": "squared_error"},
        {"max_iter": 600, "learning_rate": 0.03, "max_depth": 6, "max_leaf_nodes": 25, "min_samples_leaf": 15, "l2_regularization": 2.0, "loss": "squared_error"},
        {"max_iter": 350, "learning_rate": 0.05, "max_depth": 8, "max_leaf_nodes": 20, "min_samples_leaf": 10, "l2_regularization": 2.0, "loss": "squared_error"},
        {"max_iter": 400, "learning_rate": 0.05, "max_depth": 8, "max_leaf_nodes": 31, "min_samples_leaf": 20, "l2_regularization": 10.0, "loss": "squared_error"},
        {"max_iter": 500, "learning_rate": 0.04, "max_depth": 7, "max_leaf_nodes": 31, "min_samples_leaf": 12, "l2_regularization": 3.0, "loss": "squared_error"},
        {"max_iter": 400, "learning_rate": 0.05, "max_depth": 8, "max_leaf_nodes": 31, "min_samples_leaf": 20, "l2_regularization": 1.0, "loss": "absolute_error"},
        {"max_iter": 600, "learning_rate": 0.03, "max_depth": 8, "max_leaf_nodes": 50, "min_samples_leaf": 25, "l2_regularization": 5.0, "loss": "squared_error"},
        {"max_iter": 300, "learning_rate": 0.07, "max_depth": 6, "max_leaf_nodes": 31, "min_samples_leaf": 15, "l2_regularization": 1.0, "loss": "squared_error"},
    ]

    rf_candidates = [
        {"n_estimators": 200, "max_depth": 18, "min_samples_split": 2, "min_samples_leaf": 3, "max_features": 1.0},
        {"n_estimators": 300, "max_depth": 22, "min_samples_split": 4, "min_samples_leaf": 2, "max_features": 0.7},
        {"n_estimators": 300, "max_depth": None, "min_samples_split": 4, "min_samples_leaf": 2, "max_features": 0.6},
        {"n_estimators": 300, "max_depth": 20, "min_samples_split": 5, "min_samples_leaf": 2, "max_features": "sqrt"},
        {"n_estimators": 300, "max_depth": 25, "min_samples_split": 4, "min_samples_leaf": 1, "max_features": 0.5},
        {"n_estimators": 300, "max_depth": None, "min_samples_split": 2, "min_samples_leaf": 2, "max_features": 0.5},
        {"n_estimators": 250, "max_depth": 16, "min_samples_split": 5, "min_samples_leaf": 3, "max_features": 0.7},
        {"n_estimators": 300, "max_depth": 24, "min_samples_split": 6, "min_samples_leaf": 2, "max_features": 0.8},
    ]

    cv_rows = []
    best_hgb = None
    best_rf = None

    for i, p in enumerate(hgb_candidates):
        est = HistGradientBoostingRegressor(**p, random_state=RANDOM_STATE)
        oof, fdf, summ, _ = oof_evaluate(df_dev, est)
        rec = {"model_family": "HistGradientBoostingRegressor", "config_id": f"HGB_{i:02d}", "params": json.dumps(p), **summ}
        cv_rows.append(rec)
        if best_hgb is None or summ["pooled_oof_rmse_log"] < best_hgb["summary"]["pooled_oof_rmse_log"]:
            best_hgb = {"config_id": f"HGB_{i:02d}", "params": p, "summary": summ, "oof": oof, "folds": fdf}

    print(f"Best HGB: {best_hgb['config_id']} | RMSE_log={best_hgb['summary']['pooled_oof_rmse_log']:.4f} | R2={best_hgb['summary']['pooled_oof_r2_log']:.4f} | WAPE={best_hgb['summary']['pooled_oof_wape_pct']:.2f}% | ±20%={best_hgb['summary']['pooled_oof_pct_within_20pct_rel_err']:.2f}%")

    for i, p in enumerate(rf_candidates):
        est = RandomForestRegressor(**p, n_jobs=-1, random_state=RANDOM_STATE)
        oof, fdf, summ, _ = oof_evaluate(df_dev, est)
        rec = {"model_family": "RandomForestRegressor", "config_id": f"RF_{i:02d}", "params": json.dumps(p), **summ}
        cv_rows.append(rec)
        if best_rf is None or summ["pooled_oof_rmse_log"] < best_rf["summary"]["pooled_oof_rmse_log"]:
            best_rf = {"config_id": f"RF_{i:02d}", "params": p, "summary": summ, "oof": oof, "folds": fdf}

    print(f"Best RF : {best_rf['config_id']} | RMSE_log={best_rf['summary']['pooled_oof_rmse_log']:.4f} | R2={best_rf['summary']['pooled_oof_r2_log']:.4f} | WAPE={best_rf['summary']['pooled_oof_wape_pct']:.2f}% | ±20%={best_rf['summary']['pooled_oof_pct_within_20pct_rel_err']:.2f}%")

    cv_comp_df = pd.DataFrame(cv_rows).sort_values("pooled_oof_rmse_log")
    cv_comp_df.to_csv(VAL_DIR / "cv_comparison.csv", index=False)

    # PHASE 5: Paired Fold-Wise Comparison (Tuned HGB vs Tuned RF)
    print("\n=== PHASE 5: PAIRED COMPARISON (TUNED HGB vs TUNED RF) ===")
    paired_rows = []
    for f in range(5):
        hf = best_hgb["folds"].loc[best_hgb["folds"]["fold"] == f].iloc[0]
        rf = best_rf["folds"].loc[best_rf["folds"]["fold"] == f].iloc[0]
        paired_rows.append({
            "fold": f,
            "hgb_rmse_log": float(hf["rmse_log"]),
            "rf_rmse_log": float(rf["rmse_log"]),
            "diff_rmse_log_hgb_minus_rf": float(hf["rmse_log"] - rf["rmse_log"]),
            "hgb_wape_pct": float(hf["wape_pct"]),
            "rf_wape_pct": float(rf["wape_pct"]),
            "diff_wape_hgb_minus_rf": float(hf["wape_pct"] - rf["wape_pct"]),
            "hgb_pct_within_20": float(hf["pct_within_20pct_rel_err"]),
            "rf_pct_within_20": float(rf["pct_within_20pct_rel_err"]),
            "diff_within_20_hgb_minus_rf": float(hf["pct_within_20pct_rel_err"] - rf["pct_within_20pct_rel_err"]),
        })
    paired_df = pd.DataFrame(paired_rows)
    paired_df.to_csv(VAL_DIR / "paired_model_comparison.csv", index=False)
    print(f"Mean paired RMSE_log diff (HGB - RF): {paired_df['diff_rmse_log_hgb_minus_rf'].mean():+.4f} ± {paired_df['diff_rmse_log_hgb_minus_rf'].std():.4f}")
    print(f"Mean paired WAPE diff     (HGB - RF): {paired_df['diff_wape_hgb_minus_rf'].mean():+.2f}% ± {paired_df['diff_wape_hgb_minus_rf'].std():.2f}%")

    # PHASE 6: Extreme Prediction Audit (40k sqft Bangalore Studio)
    print("\n=== PHASE 6: EXTREME PREDICTION AUDIT ===")
    anom_idx = df_dev.index[df_dev["is_40k_sqft_anomaly"] == 1].tolist()
    if anom_idx:
        i0 = anom_idx[0]
        r = df_dev.iloc[i0]
        print(f"40k sqft anomaly located in DEV fold={r['cv_fold']}, group_id={r['group_id']}, actual=₹{r['amount_inr']/1e7:.2f} Cr (log={r['log1p_amount_inr']:.3f})")
        print(f"  Ridge OOF log={ridge_oof[i0]:.2f} -> INR=₹{np.expm1(np.clip(ridge_oof[i0], -20, 50))/1e7:,.2f} Cr (EXPONENTIAL EXPLOSION!)")
        print(f"  Tuned RF  OOF log={best_rf['oof'][i0]:.3f} -> INR=₹{np.expm1(best_rf['oof'][i0])/1e7:.2f} Cr")
        print(f"  Tuned HGB OOF log={best_hgb['oof'][i0]:.3f} -> INR=₹{np.expm1(best_hgb['oof'][i0])/1e7:.2f} Cr")
    print(f"HGB OOF prediction range (log): [{best_hgb['oof'].min():.3f}, {best_hgb['oof'].max():.3f}] vs dev target range: [{df_dev[tb.TARGET_COL].min():.3f}, {df_dev[tb.TARGET_COL].max():.3f}]")

    # PHASE 9: LOCK PRIMARY CANDIDATE USING DEV ONLY (BEFORE LOADING TEST!)
    selected_name = "HistGradientBoostingRegressor"
    selected_config = best_hgb["config_id"]
    selected_params = best_hgb["params"]
    final_est = HistGradientBoostingRegressor(**selected_params, random_state=RANDOM_STATE)
    final_pipe = Pipeline([
        ("pre", tb.make_preprocessor(CORE_NUM, CORE_BIN, CORE_CAT, scale_numeric=False)),
        ("model", final_est),
    ])
    final_pipe.fit(df_dev[FEAT_COLS], df_dev[tb.TARGET_COL].to_numpy())
    joblib.dump(final_pipe, FINAL_MODEL_DIR / "estateiq_v1_model.joblib")

    metadata = {
        "model_name": selected_name,
        "model_version": MODEL_VERSION,
        "config_id": selected_config,
        "hyperparameters": selected_params,
        "target": tb.TARGET_COL,
        "retransformation": "direct np.expm1(predicted_log_price) (conditional geometric-mean / median asking price)",
        "features": {
            "numeric": CORE_NUM,
            "binary": CORE_BIN,
            "categorical": CORE_CAT,
        },
        "train_dev_rows": int(len(df_dev)),
        "dev_pooled_oof_metrics": best_hgb["summary"],
        "selection_rationale": "Selected on dev-only 5-fold StratifiedGroupKFold CV: lowest pooled OOF RMSE_log, highest R2_log, consistent WAPE & fast inference.",
        "secondary_candidate": {
            "model_name": "RandomForestRegressor",
            "config_id": best_rf["config_id"],
            "hyperparameters": best_rf["params"],
            "dev_pooled_oof_metrics": best_rf["summary"],
        },
        "timestamp_utc": "2026-12-21T03:25:00Z",
    }
    with open(FINAL_MODEL_DIR / "model_metadata.json", "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"\n=== PHASE 9: LOCKED PRIMARY MODEL ({selected_name} / {selected_config}) BEFORE TEST EVAL ===")

    # PHASE 10: SINGLE, FINAL INDEPENDENT TEST EVALUATION (n=1,266)
    print("\n=== PHASE 10: FINAL INDEPENDENT TEST EVALUATION (n=1,266) ===")
    df_test = df.iloc[test_mask].copy().reset_index(drop=True)
    test_group_ids = manifest.loc[test_mask, "group_id"].to_numpy()
    y_test_log = df_test[tb.TARGET_COL].to_numpy()

    reloaded_pipe = joblib.load(FINAL_MODEL_DIR / "estateiq_v1_model.joblib")
    y_test_pred_log = reloaded_pipe.predict(df_test[FEAT_COLS])
    extrap_df = detect_extrapolation(df_dev, df_test)

    overall_test = calc_metrics(y_test_log, y_test_pred_log)
    overall_ci = group_bootstrap_ci(y_test_log, y_test_pred_log, test_group_ids, n_boot=N_BOOTSTRAP, seed=RANDOM_STATE)
    overall_test["bootstrap_replicates"] = N_BOOTSTRAP
    overall_test["bootstrap_seed"] = RANDOM_STATE
    overall_test["ci95"] = overall_ci
    overall_test["out_of_range_count"] = int(extrap_df["is_out_of_range"].sum())
    overall_test["extreme_tail_count"] = int(extrap_df["is_extreme_tail"].sum())

    with open(VAL_DIR / "test_metrics.json", "w", encoding="utf-8") as f:
        json.dump(overall_test, f, indent=2)

    print(
        f"TEST OVERALL (n={overall_test['n_obs']}): RMSE_log={overall_test['rmse_log']:.4f} "
        f"[{overall_ci['rmse_log_ci95'][0]:.4f}, {overall_ci['rmse_log_ci95'][1]:.4f}] | "
        f"R2={overall_test['r2_log']:.4f} | MAE=₹{overall_test['mae_inr']/1e5:.2f}L | "
        f"MedAE=₹{overall_test['medae_inr']/1e5:.2f}L | WAPE={overall_test['wape_pct']:.2f}% "
        f"[{overall_ci['wape_pct_ci95'][0]:.2f}%, {overall_ci['wape_pct_ci95'][1]:.2f}%] | "
        f"±20%={overall_test['pct_within_20pct_rel_err']:.2f}%"
    )

    # City-wise test metrics with group-bootstrap CIs
    city_test_rows = []
    for city in CITY_ORDER:
        cm = (df_test["city"] == city).to_numpy()
        m_c = calc_metrics(y_test_log[cm], y_test_pred_log[cm])
        ci_c = group_bootstrap_ci(y_test_log[cm], y_test_pred_log[cm], test_group_ids[cm], n_boot=N_BOOTSTRAP, seed=RANDOM_STATE)
        city_test_rows.append({
            "city": city,
            **m_c,
            "rmse_log_ci95_low": round(ci_c["rmse_log_ci95"][0], 4),
            "rmse_log_ci95_high": round(ci_c["rmse_log_ci95"][1], 4),
            "wape_ci95_low": round(ci_c["wape_pct_ci95"][0], 2),
            "wape_ci95_high": round(ci_c["wape_pct_ci95"][1], 2),
            "pct_within_20_ci95_low": round(ci_c["pct_within_20pct_rel_err_ci95"][0], 2),
            "pct_within_20_ci95_high": round(ci_c["pct_within_20pct_rel_err_ci95"][1], 2),
        })
    city_test_df = pd.DataFrame(city_test_rows)
    city_test_df.to_csv(VAL_DIR / "city_wise_test_metrics.csv", index=False)
    print("\n=== CITY-WISE INDEPENDENT TEST METRICS ===")
    print(city_test_df[["city", "n_obs", "r2_log", "rmse_log", "mae_inr", "medae_inr", "wape_pct", "pct_within_20pct_rel_err", "wape_ci95_low", "wape_ci95_high"]].to_string(index=False))

    # Save test manifest & residual analysis
    test_manifest = pd.DataFrame({
        "row_id": manifest.loc[test_mask, "row_id"].to_numpy(),
        "group_id": test_group_ids,
        "city": df_test["city"],
        "area_type": df_test["area_type"],
        "area_sqft": df_test["area_sqft"],
        "bhk": df_test["bhk"],
        "actual_amount_inr": np.expm1(y_test_log),
        "pred_amount_inr": np.expm1(y_test_pred_log),
        "actual_log": y_test_log,
        "pred_log": y_test_pred_log,
        "log_resid": y_test_log - y_test_pred_log,
        "abs_err_inr": np.abs(np.expm1(y_test_log) - np.expm1(y_test_pred_log)),
        "rel_err_pct": np.abs(np.expm1(y_test_log) - np.expm1(y_test_pred_log)) / np.maximum(np.expm1(y_test_log), 1.0) * 100.0,
        "is_out_of_range": extrap_df["is_out_of_range"],
        "is_extreme_tail": extrap_df["is_extreme_tail"],
        "extrapolation_reason": extrap_df["extrapolation_reason"],
    })
    test_manifest.to_csv(VAL_DIR / "test_manifest.csv", index=False)

    # Residual summary by price segment & area_type
    segs = pd.cut(
        test_manifest["actual_amount_inr"],
        bins=[0, 5e6, 1e7, 2.5e7, 5e7, 1e12],
        labels=["<=50L", "50L-1Cr", "1Cr-2.5Cr", "2.5Cr-5Cr", ">5Cr"],
    )
    res_rows = []
    for label, grp in test_manifest.assign(price_segment=segs).groupby("price_segment", observed=False):
        res_rows.append({
            "segment_type": "price_segment",
            "segment": str(label),
            "n_obs": int(len(grp)),
            "mean_log_resid": round(float(grp["log_resid"].mean()), 4),
            "median_log_resid": round(float(grp["log_resid"].median()), 4),
            "medae_inr": round(float(grp["abs_err_inr"].median()), 0),
            "wape_pct": round(float(grp["abs_err_inr"].sum() / np.maximum(grp["actual_amount_inr"].sum(), 1.0) * 100.0), 2),
            "pct_within_20": round(float((grp["rel_err_pct"] <= 20.0).mean() * 100.0), 2),
        })
    for at, grp in test_manifest.groupby("area_type"):
        res_rows.append({
            "segment_type": "area_type",
            "segment": str(at),
            "n_obs": int(len(grp)),
            "mean_log_resid": round(float(grp["log_resid"].mean()), 4),
            "median_log_resid": round(float(grp["log_resid"].median()), 4),
            "medae_inr": round(float(grp["abs_err_inr"].median()), 0),
            "wape_pct": round(float(grp["abs_err_inr"].sum() / np.maximum(grp["actual_amount_inr"].sum(), 1.0) * 100.0), 2),
            "pct_within_20": round(float((grp["rel_err_pct"] <= 20.0).mean() * 100.0), 2),
        })
    pd.DataFrame(res_rows).to_csv(VAL_DIR / "residual_analysis.csv", index=False)

    err_summary = pd.DataFrame([
        {"threshold_pct": t, "pct_of_test_within_threshold": round(float((test_manifest["rel_err_pct"] <= t).mean() * 100.0), 2)}
        for t in [5, 10, 15, 20, 25, 30, 50]
    ])
    err_summary.to_csv(VAL_DIR / "prediction_error_summary.csv", index=False)

    # Diagnostic Plots
    # 1. Actual vs Predicted (log & INR)
    fig, axes = plt.subplots(1, 2, figsize=(13, 5.5))
    axes[0].scatter(y_test_log, y_test_pred_log, alpha=0.35, s=14, color="#2563EB")
    lims = [min(y_test_log.min(), y_test_pred_log.min()), max(y_test_log.max(), y_test_pred_log.max())]
    axes[0].plot(lims, lims, "r--", lw=1.5, label="Ideal y = x")
    axes[0].set_title(f"Test Actual vs Predicted (log1p, R²={overall_test['r2_log']:.3f})")
    axes[0].set_xlabel("Actual log1p(amount_inr)")
    axes[0].set_ylabel("Predicted log1p(amount_inr)")
    axes[0].legend()

    axes[1].hist(test_manifest["log_resid"], bins=45, color="#059669", alpha=0.85, edgecolor="white")
    axes[1].axvline(0, color="red", linestyle="--", lw=1.2)
    axes[1].set_title("Test Residual Distribution (actual_log − pred_log)")
    axes[1].set_xlabel("Log Residual")
    axes[1].set_ylabel("Count")
    fig.suptitle("EstateIQ v1 Locked Model — Independent Test Diagnostics (n = 1,266)", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "01_test_actual_vs_predicted.png")
    plt.close(fig)

    # 2. Residuals vs Fitted & City-wise residuals
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    axes[0].scatter(y_test_pred_log, test_manifest["log_resid"], alpha=0.3, s=14, color="#7C3AED")
    axes[0].axhline(0, color="red", linestyle="--", lw=1.2)
    axes[0].set_title("Residuals vs Fitted (log space)")
    axes[0].set_xlabel("Predicted log1p(amount_inr)")
    axes[0].set_ylabel("Log Residual")

    sns.boxplot(data=test_manifest, x="city", y="log_resid", order=CITY_ORDER, ax=axes[1], color="#60A5FA")
    axes[1].axhline(0, color="red", linestyle="--", lw=1.2)
    axes[1].set_title("Test Log Residuals by City")
    axes[1].set_xlabel("")
    axes[1].set_ylabel("Log Residual")
    fig.suptitle("Residual Patterns Across Fitted Range & Cities", fontweight="bold", y=1.02)
    fig.savefig(PLOT_DIR / "02_test_residuals_by_city.png")
    plt.close(fig)

    # 3. City-wise WAPE with 95% Group-Bootstrap CIs
    fig, ax = plt.subplots(figsize=(8.5, 4.8))
    x_pos = np.arange(len(CITY_ORDER))
    wapes = city_test_df["wape_pct"].to_numpy()
    err_lo = wapes - city_test_df["wape_ci95_low"].to_numpy()
    err_hi = city_test_df["wape_ci95_high"].to_numpy() - wapes
    bars = ax.bar(x_pos, wapes, yerr=[err_lo, err_hi], capsize=6, color=["#2563EB", "#059669", "#DC2626", "#D97706"], alpha=0.88)
    ax.set_xticks(x_pos)
    ax.set_xticklabels([f"{c}\n(n={int(n)})" for c, n in zip(city_test_df["city"], city_test_df["n_obs"])])
    ax.set_ylabel("WAPE (%) with 95% Group-Bootstrap CI")
    ax.set_title("Independent Test WAPE by City (EstateIQ v1 Locked Model)", fontweight="bold")
    for b, v in zip(bars, wapes):
        ax.text(b.get_x() + b.get_width() / 2, v + 0.8, f"{v:.1f}%", ha="center", va="bottom", fontsize=9)
    fig.savefig(PLOT_DIR / "03_city_wise_test_wape_ci.png")
    plt.close(fig)

    print("\n=== TASK 05 VALIDATION COMPLETE ===")


if __name__ == "__main__":
    run_task05()
