"""EstateIQ - Task 04: Baseline & Pooled Multi-City Regression Pipeline.

Reads processed datasets strictly read-only:
  - data/processed/estateiq_training_ready.csv
  - data/processed/estateiq_cleaned.csv

CRITICAL INTEGRITY RULES:
  - Independent test partition (~20% of groups) is held out BEFORE any CV,
    preprocessing, scaling, smearing factor calculation, or model selection.
  - All imputers, scalers, and encoders fit INSIDE each CV training fold.
  - No target-derived or raw-text leakage columns ever enter X.
  - Does NOT touch data/raw/ or Task 02 cleaned outputs.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Lasso, LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeRegressor

ROOT = Path(__file__).resolve().parent.parent
TRAIN_PATH = ROOT / "data" / "processed" / "estateiq_training_ready.csv"
CLEANED_PATH = ROOT / "data" / "processed" / "estateiq_cleaned.csv"
MODEL_DIR = ROOT / "models" / "experiments"
REPORT_DIR = ROOT / "reports" / "modeling"

RANDOM_STATE = 42
CITY_ORDER = ["Bangalore", "Pune", "Mumbai", "Nagpur"]

TARGET_COL = "log1p_amount_inr"
RAW_TARGET_COL = "amount_inr"

CORE_NUM_FEATURES = [
    "area_sqft",
    "bhk",
    "bathroom_num",
    "balcony_num",
    "floor_num",
    "total_floors",
    "parking_covered",
]
CORE_BIN_FEATURES = [
    "overlooking_park",
    "overlooking_pool",
    "overlooking_main_road",
]
CORE_CAT_FEATURES = [
    "city",
    "area_type",
    "furnishing",
    "transaction",
    "facing",
    "ownership",
]
FORBIDDEN_COLS = {
    "amount_inr",
    "log1p_amount_inr",
    "Price (in rupees)",
    "Description",
    "Index",
    "title_raw",
    "society_raw",
    "locality_candidate",
    "group_id",
    "row_id",
    "partition",
    "cv_fold",
}


class UnionFind:
    def __init__(self, n: int):
        self.parent = list(range(n))

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


def build_group_ids(df_train: pd.DataFrame, eligible_audit: pd.DataFrame) -> np.ndarray:
    """Union rows that share either:
      1. Near-duplicate key: (city, title_raw, area_sqft, amount_inr)
      2. Exact collision on all 22 reduced modeling columns
    """
    n = len(df_train)
    uf = UnionFind(n)

    # Key 1: near-duplicate key from audit table
    near_keys = (
        eligible_audit["city"].astype(str) + "||"
        + eligible_audit["title_raw"].astype(str) + "||"
        + eligible_audit["area_sqft"].astype(str) + "||"
        + eligible_audit["amount_inr"].astype(str)
    )
    first_seen: Dict[str, int] = {}
    for i, k in enumerate(near_keys):
        if k in first_seen:
            uf.union(first_seen[k], i)
        else:
            first_seen[k] = i

    # Key 2: projected collisions on modeling columns (excluding targets to stay clean)
    feat_cols = CORE_NUM_FEATURES + CORE_BIN_FEATURES + CORE_CAT_FEATURES
    proj_keys = df_train[feat_cols].astype(str).agg("||".join, axis=1)
    first_seen_proj: Dict[str, int] = {}
    for i, k in enumerate(proj_keys):
        if k in first_seen_proj:
            uf.union(first_seen_proj[k], i)
        else:
            first_seen_proj[k] = i

    roots = [uf.find(i) for i in range(n)]
    unique_roots = {r: idx for idx, r in enumerate(sorted(set(roots)))}
    return np.array([unique_roots[r] for r in roots], dtype=int)


def build_strat_labels(df: pd.DataFrame) -> np.ndarray:
    """Composite stratification label: city + binned log price."""
    labels = pd.Series(index=df.index, dtype=str)
    for city in CITY_ORDER:
        m = df["city"] == city
        n_bins = 2 if city == "Nagpur" else 4
        bins = pd.qcut(df.loc[m, TARGET_COL], q=n_bins, labels=False, duplicates="drop")
        labels.loc[m] = city + "_q" + bins.astype(str)
    return labels.to_numpy()


def make_preprocessor(
    num_cols: List[str],
    bin_cols: List[str],
    cat_cols: List[str],
    scale_numeric: bool,
    sparse_ohe: bool = False,
) -> ColumnTransformer:
    num_steps = [("imputer", SimpleImputer(strategy="median", add_indicator=True))]
    if scale_numeric:
        num_steps.append(("scaler", StandardScaler()))
    num_pipe = Pipeline(num_steps)

    bin_pipe = Pipeline([("imputer", SimpleImputer(strategy="most_frequent"))])

    cat_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="constant", fill_value="Unknown")),
        ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=sparse_ohe)),
    ])

    transformers = []
    if num_cols:
        transformers.append(("num", num_pipe, num_cols))
    if bin_cols:
        transformers.append(("bin", bin_pipe, bin_cols))
    if cat_cols:
        transformers.append(("cat", cat_pipe, cat_cols))

    return ColumnTransformer(transformers=transformers, remainder="drop")


def get_model_specs() -> List[Tuple[str, object, bool, dict]]:
    """Return (name, estimator, scale_numeric, config_dict)."""
    return [
        ("DummyRegressor", DummyRegressor(strategy="median"), False, {"strategy": "median"}),
        ("LinearRegression", LinearRegression(), True, {}),
        ("Ridge", Ridge(alpha=1.0, random_state=RANDOM_STATE), True, {"alpha": 1.0}),
        ("Lasso", Lasso(alpha=0.001, max_iter=10000, random_state=RANDOM_STATE), True, {"alpha": 0.001}),
        (
            "DecisionTreeRegressor",
            DecisionTreeRegressor(max_depth=12, min_samples_leaf=10, random_state=RANDOM_STATE),
            False,
            {"max_depth": 12, "min_samples_leaf": 10},
        ),
        (
            "RandomForestRegressor",
            RandomForestRegressor(
                n_estimators=200,
                max_depth=18,
                min_samples_leaf=3,
                n_jobs=-1,
                random_state=RANDOM_STATE,
            ),
            False,
            {"n_estimators": 200, "max_depth": 18, "min_samples_leaf": 3},
        ),
        (
            "HistGradientBoostingRegressor",
            HistGradientBoostingRegressor(
                max_iter=300,
                learning_rate=0.05,
                max_depth=8,
                min_samples_leaf=20,
                l2_regularization=1.0,
                random_state=RANDOM_STATE,
            ),
            False,
            {"max_iter": 300, "learning_rate": 0.05, "max_depth": 8, "min_samples_leaf": 20, "l2_regularization": 1.0},
        ),
    ]


def compute_metrics(y_log_true: np.ndarray, y_log_pred: np.ndarray, smearing_factor: float = 1.0) -> dict:
    y_true_inr = np.expm1(y_log_true)
    y_pred_direct = np.clip(np.expm1(y_log_pred), a_min=0.0, a_max=None)
    y_pred_smear = np.clip(np.expm1(y_log_pred) * smearing_factor, a_min=0.0, a_max=None)

    abs_err = np.abs(y_true_inr - y_pred_direct)
    abs_err_smear = np.abs(y_true_inr - y_pred_smear)
    pct_err = abs_err / np.maximum(y_true_inr, 1.0)

    return {
        "rmse_log": float(np.sqrt(mean_squared_error(y_log_true, y_log_pred))),
        "mae_log": float(mean_absolute_error(y_log_true, y_log_pred)),
        "r2_log": float(r2_score(y_log_true, y_log_pred)),
        "mae_inr": float(np.mean(abs_err)),
        "medae_inr": float(np.median(abs_err)),
        "rmse_inr": float(np.sqrt(mean_squared_error(y_true_inr, y_pred_direct))),
        "wape": float(np.sum(abs_err) / np.maximum(np.sum(y_true_inr), 1.0) * 100.0),
        "mape": float(np.mean(pct_err) * 100.0),
        "within_20pct": float(np.mean(pct_err <= 0.20) * 100.0),
        "mae_inr_smearing": float(np.mean(abs_err_smear)),
        "wape_smearing": float(np.sum(abs_err_smear) / np.maximum(np.sum(y_true_inr), 1.0) * 100.0),
        "smearing_factor": float(smearing_factor),
    }


def evaluate_model_cv(
    df_dev: pd.DataFrame,
    num_cols: List[str],
    bin_cols: List[str],
    cat_cols: List[str],
    estimator_factory,
    scale_numeric: bool,
) -> Tuple[pd.DataFrame, pd.DataFrame, dict]:
    """Run 5-fold grouped CV using pre-assigned cv_fold column inside df_dev."""
    feat_cols = num_cols + bin_cols + cat_cols
    assert FORBIDDEN_COLS.isdisjoint(feat_cols), f"Leakage detected: {FORBIDDEN_COLS.intersection(feat_cols)}"

    X_dev = df_dev[feat_cols].copy()
    y_dev = df_dev[TARGET_COL].to_numpy()
    folds = df_dev["cv_fold"].to_numpy()

    fold_rows = []
    oof_pred = np.zeros(len(df_dev), dtype=float)
    oof_smear_factors = np.ones(len(df_dev), dtype=float)

    t0 = time.perf_counter()
    for fold in sorted(np.unique(folds)):
        tr_mask = folds != fold
        va_mask = folds == fold

        pre = make_preprocessor(num_cols, bin_cols, cat_cols, scale_numeric=scale_numeric, sparse_ohe=False)
        pipe = Pipeline([("pre", pre), ("model", estimator_factory())])
        pipe.fit(X_dev.iloc[tr_mask], y_dev[tr_mask])

        # Duan smearing factor computed strictly from TRAINING fold residuals
        tr_pred = pipe.predict(X_dev.iloc[tr_mask])
        tr_resid = y_dev[tr_mask] - tr_pred
        smearing = float(np.mean(np.exp(np.clip(tr_resid, -5.0, 5.0))))

        va_pred = pipe.predict(X_dev.iloc[va_mask])
        oof_pred[va_mask] = va_pred
        oof_smear_factors[va_mask] = smearing

        m = compute_metrics(y_dev[va_mask], va_pred, smearing_factor=smearing)
        m["fold"] = int(fold)
        m["n_train"] = int(tr_mask.sum())
        m["n_val"] = int(va_mask.sum())
        fold_rows.append(m)

    elapsed = time.perf_counter() - t0
    fold_df = pd.DataFrame(fold_rows)

    # City-wise OOF metrics (using fold-specific training smearing factor)
    city_rows = []
    for city in CITY_ORDER:
        cm = (df_dev["city"] == city).to_numpy()
        sf_city = float(np.mean(oof_smear_factors[cm]))
        cm_metrics = compute_metrics(y_dev[cm], oof_pred[cm], smearing_factor=sf_city)
        cm_metrics["city"] = city
        cm_metrics["n_obs"] = int(cm.sum())
        city_rows.append(cm_metrics)
    city_df = pd.DataFrame(city_rows)

    summary = {
        "rmse_log_mean": float(fold_df["rmse_log"].mean()),
        "rmse_log_std": float(fold_df["rmse_log"].std()),
        "mae_log_mean": float(fold_df["mae_log"].mean()),
        "r2_log_mean": float(fold_df["r2_log"].mean()),
        "r2_log_std": float(fold_df["r2_log"].std()),
        "mae_inr_mean": float(fold_df["mae_inr"].mean()),
        "medae_inr_mean": float(fold_df["medae_inr"].mean()),
        "rmse_inr_mean": float(fold_df["rmse_inr"].mean()),
        "wape_mean": float(fold_df["wape"].mean()),
        "mape_mean": float(fold_df["mape"].mean()),
        "within_20pct_mean": float(fold_df["within_20pct"].mean()),
        "mae_inr_smearing_mean": float(fold_df["mae_inr_smearing"].mean()),
        "wape_smearing_mean": float(fold_df["wape_smearing"].mean()),
        "smearing_factor_mean": float(fold_df["smearing_factor"].mean()),
        "cv_runtime_sec": round(elapsed, 3),
    }
    return fold_df, city_df, summary


def run_task04() -> dict:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(TRAIN_PATH)
    cleaned = pd.read_csv(CLEANED_PATH)
    eligible_audit = cleaned[cleaned["training_eligible"] == 1].reset_index(drop=True)
    assert len(df) == len(eligible_audit) == 6318, "Dataset count mismatch!"

    # Build group IDs & composite stratification labels
    group_ids = build_group_ids(df, eligible_audit)
    strat_labels = build_strat_labels(df)

    # Outer split: 5-fold StratifiedGroupKFold -> fold 0 is held-out TEST (~20%), folds 1..4 are DEV (~80%)
    sgkf_outer = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    dev_idx, test_idx = next(sgkf_outer.split(df, strat_labels, groups=group_ids))

    partition = np.array(["test"] * len(df), dtype=object)
    partition[dev_idx] = "dev"

    cv_fold = np.full(len(df), -1, dtype=int)
    df_dev_tmp = df.iloc[dev_idx].copy()
    sgkf_inner = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    for f, (_, va_rel) in enumerate(sgkf_inner.split(df_dev_tmp, strat_labels[dev_idx], groups=group_ids[dev_idx])):
        cv_fold[dev_idx[va_rel]] = f

    # Flag 40k sqft anomaly (Bangalore Studio 40,000 sqft)
    is_40k = ((df["city"] == "Bangalore") & (df["area_sqft"] >= 35000) & (df["bhk"] <= 1.0)).astype(int)

    manifest = pd.DataFrame({
        "row_id": np.arange(len(df)),
        "group_id": group_ids,
        "partition": partition,
        "cv_fold": cv_fold,
        "city": df["city"],
        "is_near_dup_flag": eligible_audit["is_near_dup_flag"].astype(int),
        "is_extreme_price_flag": eligible_audit["is_extreme_price_flag"].astype(int),
        "is_40k_sqft_anomaly": is_40k,
    })
    manifest.to_csv(REPORT_DIR / "split_manifest.csv", index=False)

    # Check group leakage
    dev_groups = set(manifest.loc[manifest["partition"] == "dev", "group_id"])
    test_groups = set(manifest.loc[manifest["partition"] == "test", "group_id"])
    assert dev_groups.isdisjoint(test_groups), "Group leaked across dev and test!"

    df_dev = df.iloc[dev_idx].copy().reset_index(drop=True)
    df_dev["cv_fold"] = cv_fold[dev_idx]
    df_dev["is_40k_sqft_anomaly"] = is_40k.iloc[dev_idx].to_numpy()

    print("=== SPLIT SUMMARY ===")
    print(f"Total eligible: {len(df):,} | Unique groups: {len(set(group_ids)):,}")
    print(f"Dev: {len(dev_idx):,} ({len(dev_idx)/len(df)*100:.1f}%) | Test (UNTOUCHED): {len(test_idx):,} ({len(test_idx)/len(df)*100:.1f}%)")
    print("Partition x City:")
    print(pd.crosstab(manifest["partition"], manifest["city"])[CITY_ORDER].to_string())
    print("\nCV Fold x City (dev only):")
    print(pd.crosstab(manifest.loc[manifest["partition"] == "dev", "cv_fold"], manifest.loc[manifest["partition"] == "dev", "city"])[CITY_ORDER].to_string())

    # Evaluate all 7 models on identical grouped CV folds (Experiment A: Core features)
    comparison_rows = []
    all_fold_rows = []
    all_city_rows = []
    configs = {
        "catboost_status": "not_installed_skipped_optional",
        "target": TARGET_COL,
        "core_features": {
            "numeric": CORE_NUM_FEATURES,
            "binary": CORE_BIN_FEATURES,
            "categorical": CORE_CAT_FEATURES,
        },
        "models": {},
    }

    print("\n=== 5-FOLD GROUPED CV MODEL COMPARISON (CORE FEATURES) ===")
    for name, template_est, scale_num, params in get_model_specs():
        # Factory returning fresh unfitted estimator with identical params
        from sklearn.base import clone
        fold_df, city_df, summary = evaluate_model_cv(
            df_dev,
            CORE_NUM_FEATURES,
            CORE_BIN_FEATURES,
            CORE_CAT_FEATURES,
            lambda e=template_est: clone(e),
            scale_numeric=scale_num,
        )
        fold_df.insert(0, "model", name)
        city_df.insert(0, "model", name)
        all_fold_rows.append(fold_df)
        all_city_rows.append(city_df)

        row = {"model": name, **summary}
        comparison_rows.append(row)
        configs["models"][name] = {"params": params, "scale_numeric": scale_num}

        # Fit experimental artifact on full DEV set ONLY (test untouched!)
        feat_cols = CORE_NUM_FEATURES + CORE_BIN_FEATURES + CORE_CAT_FEATURES
        full_pipe = Pipeline([
            ("pre", make_preprocessor(CORE_NUM_FEATURES, CORE_BIN_FEATURES, CORE_CAT_FEATURES, scale_numeric=scale_num)),
            ("model", clone(template_est)),
        ])
        full_pipe.fit(df_dev[feat_cols], df_dev[TARGET_COL].to_numpy())
        joblib.dump(full_pipe, MODEL_DIR / f"{name}.joblib")

        print(
            f"  {name:30s} | RMSE_log={summary['rmse_log_mean']:.4f}±{summary['rmse_log_std']:.4f} "
            f"| R2={summary['r2_log_mean']:.4f} | MAE=₹{summary['mae_inr_mean']/1e5:6.2f}L "
            f"| WAPE={summary['wape_mean']:5.2f}% | ±20%={summary['within_20pct_mean']:5.2f}%"
        )

    comp_df = pd.DataFrame(comparison_rows).sort_values("rmse_log_mean")
    comp_df.to_csv(REPORT_DIR / "model_comparison.csv", index=False)
    pd.concat(all_fold_rows, ignore_index=True).to_csv(REPORT_DIR / "cross_validation_results.csv", index=False)
    city_cv_df = pd.concat(all_city_rows, ignore_index=True)
    city_cv_df.to_csv(REPORT_DIR / "city_wise_cv_results.csv", index=False)

    # Save model configurations JSON
    with open(REPORT_DIR / "model_configurations.json", "w", encoding="utf-8") as f:
        json.dump(configs, f, indent=2)

    # Print city-wise CV for top 2 models
    top_model_name = comp_df.iloc[0]["model"]
    print(f"\n=== CITY-WISE CV FOR TOP MODEL ({top_model_name}) ===")
    print(city_cv_df[city_cv_df["model"] == top_model_name][["city", "n_obs", "r2_log", "rmse_log", "mae_inr", "medae_inr", "wape", "within_20pct"]].to_string(index=False))

    # Controlled Ablation Studies (using HistGradientBoostingRegressor & Ridge on identical folds)
    print("\n=== CONTROLLED ABLATION STUDIES (HistGradientBoostingRegressor) ===")
    ablation_specs = [
        ("A_core_features", df_dev, CORE_NUM_FEATURES, CORE_BIN_FEATURES, CORE_CAT_FEATURES),
        ("B_plus_floor_ratio", df_dev, CORE_NUM_FEATURES + ["floor_ratio"], CORE_BIN_FEATURES, CORE_CAT_FEATURES),
        ("C_plus_parking_invalid_flag", df_dev, CORE_NUM_FEATURES, CORE_BIN_FEATURES + ["parking_invalid_flag"], CORE_CAT_FEATURES),
        ("D_plus_property_type", df_dev, CORE_NUM_FEATURES, CORE_BIN_FEATURES, CORE_CAT_FEATURES + ["property_type"]),
        ("E_without_area_type", df_dev, CORE_NUM_FEATURES, CORE_BIN_FEATURES, [c for c in CORE_CAT_FEATURES if c != "area_type"]),
        ("F_without_40k_sqft_anomaly", df_dev[df_dev["is_40k_sqft_anomaly"] == 0].reset_index(drop=True), CORE_NUM_FEATURES, CORE_BIN_FEATURES, CORE_CAT_FEATURES),
    ]

    hgb_params = dict(max_iter=300, learning_rate=0.05, max_depth=8, min_samples_leaf=20, l2_regularization=1.0, random_state=RANDOM_STATE)
    ablation_rows = []
    for exp_name, exp_df, n_cols, b_cols, c_cols in ablation_specs:
        _, _, s = evaluate_model_cv(
            exp_df,
            n_cols,
            b_cols,
            c_cols,
            lambda p=hgb_params: HistGradientBoostingRegressor(**p),
            scale_numeric=False,
        )
        ablation_rows.append({"experiment": exp_name, "n_dev_rows": len(exp_df), "n_features": len(n_cols) + len(b_cols) + len(c_cols), **s})
        print(f"  {exp_name:30s} | n={len(exp_df):,} | RMSE_log={s['rmse_log_mean']:.4f} | R2={s['r2_log_mean']:.4f} | WAPE={s['wape_mean']:.2f}% | ±20%={s['within_20pct_mean']:.2f}%")

    pd.DataFrame(ablation_rows).to_csv(REPORT_DIR / "ablation_results.csv", index=False)

    return {
        "dev_rows": len(dev_idx),
        "test_rows": len(test_idx),
        "unique_groups": len(set(group_ids)),
        "top_model": top_model_name,
    }


if __name__ == "__main__":
    res = run_task04()
    print("\n=== TASK 04 PIPELINE COMPLETE ===", res)
