# EstateIQ — Local SHAP Explanation Report

Representative median-price development observations (1 per target city), generated with exact `shap.TreeExplainer` grouped back to the 16 original input features. Full table: [local_explanation_examples.csv](local_explanation_examples.csv).

*Base value (`log1p` space): **`16.0843`**. Additivity error for every example: **`0.000000`**.*

| City | Actual Asking Price | Predicted Asking Price | Pred (`log1p`) | Σ Grouped SHAP | Top Positive Drivers | Top Negative Drivers |
|---|---:|---:|---:|---:|---|---|
| **Bangalore** | ₹87.0 Lac | ₹1.04 Cr | `16.1546` | `+0.0703` | `total_floors (+0.248)`, `area_type (+0.129)`, `ownership (+0.014)` | `city (-0.131)`, `bathroom_num (-0.112)`, `floor_num (-0.045)` |
| **Pune** | ₹70.0 Lac | ₹82.1 Lac | `15.9212` | `-0.1631` | `area_type (+0.139)`, `overlooking_main_road (+0.037)`, `furnishing (+0.018)` | `bathroom_num (-0.129)`, `total_floors (-0.110)`, `city (-0.067)` |
| **Mumbai** | ₹2.22 Cr | ₹2.21 Cr | `16.9133` | `+0.8290` | `city (+0.695)`, `area_sqft (+0.288)`, `total_floors (+0.264)` | `area_type (-0.175)`, `bathroom_num (-0.154)`, `floor_num (-0.087)` |
| **Nagpur** | ₹48.0 Lac | ₹51.0 Lac | `15.4445` | `-0.6397` | `area_type (+0.090)`, `furnishing (+0.069)`, `overlooking_park (+0.021)` | `city (-0.375)`, `area_sqft (-0.265)`, `bathroom_num (-0.132)` |

### Waterfall Plots
- [Bangalore Waterfall](plots/waterfall_bangalore.png)
- [Pune Waterfall](plots/waterfall_pune.png)
- [Mumbai Waterfall](plots/waterfall_mumbai.png)
- [Nagpur Waterfall](plots/waterfall_nagpur.png)

> Note: Positive/negative numbers are additive **`log1p` model-output contributions**, not causal rupee impacts.
