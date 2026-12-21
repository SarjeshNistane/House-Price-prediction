# EstateIQ — Global SHAP Explainability Report

**Model Explained:** `models/final/estateiq_v1_model.joblib` (`HistGradientBoostingRegressor`, `HGB_02`, v`1.0.0` — untouched)  
**SHAP Version:** `0.49.1` | **Scikit-learn Version:** `1.7.2`  
**Method:** Exact **`shap.TreeExplainer`** on transformed `ColumnTransformer` feature matrix (`44` encoded features)  
**Explanation Sample:** `n = 1,071` city-representative records from **`dev` ONLY** (zero test records used)  
**Mathematical Verification:**
- Base value (`log1p` space): **`16.0843`** (~₹96.7 Lac geometric baseline)
- Max raw additivity error: **`7.11e-14`** (machine precision)
- Max grouped additivity error: **`7.11e-14`** (machine precision)
- Max pipeline-vs-estimator prediction difference: **`0.00e+00`**

> **Interpretation Warning:** SHAP values are additive contributions in **`log1p(asking_price_inr)` space**, NOT additive INR amounts. They describe learned statistical associations inside the model — **not causal effects** or verified market determinants.

## Top Grouped Original Features ([shap_global_summary.csv](shap_global_summary.csv))

![Global SHAP Bar Importance](plots/global_shap_importance.png)  
![Global SHAP Summary Beeswarm](plots/global_shap_summary.png)  
![Area Dependence by City](plots/dependence_area_sqft.png)

*Grouping rule:* One-hot encoded columns and missingness indicators belonging to the same original input feature are **summed per observation** before taking `mean(|SHAP|)`, preserving exact row-level additivity.

| Rank | Original Feature | Mean \|SHAP\| (log1p) | Share of Attribution |
|---:|---|---:|---:|
| 1 | **`area_sqft`** | `0.3186` | **28.40%** |
| 2 | **`city`** | `0.2458` | **21.91%** |
| 3 | **`bathroom_num`** | `0.1992` | **17.76%** |
| 4 | **`area_type`** | `0.1035` | **9.23%** |
| 5 | **`total_floors`** | `0.1003` | **8.94%** |

*(Top 5 features account for **86.24%** of total model attribution; `shap_feature_contributions.csv` provides the full 44-column encoded breakdown.)*
