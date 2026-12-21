# EstateIQ — Group-Aware Split Conformal Calibration Report

**Separate Conformal Artifact:** `models/estateiq_v1_conformal_model.joblib` (v`1.0.0-conformal`)  
**Metadata:** `models/estateiq_v1_conformal_metadata.json`  
**Original Task 05 Model:** `models/final/estateiq_v1_model.joblib` — **UNTOUCHED**  
**Calibration Method:** Pooled group-aware split conformal prediction (`max(|actual_log - pred_log|)` per near-duplicate group).

## Lineage & Strict 3-Way Group Isolation
Using `StratifiedGroupKFold(n_splits=5, random_state=42)` inside `dev` ONLY:
- **Model-fitting subset (`fit`):** **4,046 rows** (`3,890` groups)
- **Conformal calibration subset (`cal`):** **1,006 rows** (`974` groups) — `Bangalore`: 462, `Pune`: 348, `Mumbai`: 143, `Nagpur`: 53
- **Independent test subset (`test`):** **1,266 rows** — strictly excluded from fitting, calibration, and quantile choice.
- **Pairwise overlap:** `fit ∩ cal = ∅`, `fit ∩ test = ∅`, `cal ∩ test = ∅` (verified by automated assertions).

## Locked Finite-Sample-Corrected Quantiles (`log1p` Space)
Formula: `q = s[ceil((n_groups + 1) * coverage) - 1]` with `n_groups = 974`.

| Nominal Coverage | Locked Group-Max Quantile `q` | Row-Level Quantile (Ref) | Interval Formula (INR) |
|---:|---:|---:|---|
| **80%** | **`0.4061`** | `0.4008` | `[max(expm1(y_hat − 0.4061), 0), expm1(y_hat + 0.4061)]` |
| **90%** | **`0.5505`** | `0.5412` | `[max(expm1(y_hat − 0.5505), 0), expm1(y_hat + 0.5505)]` |
| **95%** | **`0.6880`** | `0.6823` | `[max(expm1(y_hat − 0.6880), 0), expm1(y_hat + 0.6880)]` |

Because `expm1` is exponential, resulting INR intervals are **asymmetric** around the point estimate (wider above than below). Because Nagpur has only `53` calibration groups, separate city-wise calibration was deliberately **not** fitted; pooled group-max calibration was locked before test evaluation.
