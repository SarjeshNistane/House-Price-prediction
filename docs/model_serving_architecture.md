# EstateIQ Model-Serving Architecture

## Artifact Consistency Rule
To guarantee strict mathematical consistency between point estimates, conformal prediction intervals, and SHAP explanations, **all three serving outputs use the exact same fitted estimator**:

- **Primary serving artifact:** `models/estateiq_v1_conformal_model.joblib` (`v1.0.0-conformal`)
- **Matching metadata:** `models/estateiq_v1_conformal_metadata.json`
- **Preserved reference artifact (unmixed, NOT loaded by API):** `models/final/estateiq_v1_model.joblib` (`v1.0.0`, full-`dev` Task 05 model)

## Conformal Interval Formulation
Finite-sample-corrected group-max order statistic (`n_groups = 974`):
`k = ceil((n_groups + 1) * coverage)`

| Nominal Level | Locked Quantile `q` (`log1p`) | Independent Test Coverage (`n=1,266`) |
|---:|---:|---:|
| `80%` | `0.4061` | `79.23%` `[76.86%, 81.56%]` |
| `90%` | `0.5505` | `88.55%` `[86.73%, 90.32%]` |
| `95%` | `0.6880` | `93.76%` `[92.39%, 95.04%]` |

## City-Specific Uncertainty Disclosures
- **Bangalore** (`n=588`): `89.97%` at 90% nominal
- **Pune** (`n=432`): `90.97%` at 90% nominal
- **Nagpur** (`n=63`): `90.48%` at 90% nominal (low-sample warning; test `R² = 0.176`)
- **Mumbai** (`n=183`): **`77.60%`** at 90% nominal (**undercoverage warning** surfaced on every Mumbai response)

## SHAP Coupling
`model_loader.py` initializes `shap.TreeExplainer` directly on `conformal_pipeline.named_steps["model"]` once at startup and aggregates encoded column attributions back to the 16 original input features, preserving exact row-level additivity.
