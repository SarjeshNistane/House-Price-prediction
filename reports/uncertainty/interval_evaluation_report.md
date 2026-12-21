# EstateIQ — Independent Test Prediction Interval Evaluation Report

**Evaluated Once on Untouched Test Set:** `n = 1,266` listings  
**Method:** Locked pooled group-aware split conformal (`group_max`, v`1.0.0-conformal`)  
**Bootstrap Uncertainty:** `B = 1,000` group-aware bootstrap replicates (`seed = 42`).

## 1. Overall Empirical Test Coverage ([prediction_interval_metrics.csv](prediction_interval_metrics.csv))

| Nominal Coverage | Quantile `q` (log) | Empirical Coverage (%) | 95% Group-Bootstrap CI | Median Width (INR) | Mean Rel. Width (%) |
|---:|---:|---:|---:|---:|---:|
| **80%** | `0.4061` | **`79.23%`** | `[76.86%, 81.56%]` | ₹69.5 Lac | `83.47%` |
| **90%** | `0.5505` | **`88.55%`** | `[86.73%, 90.32%]` | ₹96.4 Lac | `115.74%` |
| **95%** | `0.6880` | **`93.76%`** | `[92.39%, 95.04%]` | ₹123.8 Lac | `148.71%` |

Every nominal target falls cleanly inside its 95% group-bootstrap confidence interval — confirming strong **marginal** calibration on held-out data.

## 2. City-Wise Empirical Coverage ([city_wise_interval_coverage.csv](city_wise_interval_coverage.csv))

![90% Coverage by City](plots/01_interval_coverage_by_city.png)  
![Sample 90% Prediction Intervals](plots/02_test_prediction_intervals_sample.png)

| City | n (`test`) | 80% Coverage (CI) | **90% Coverage (CI)** | 95% Coverage (CI) | 90% Median Width |
|---|---:|---:|---:|---:|---:|
| **Bangalore** | 588 | 80.10% `[76.6, 83.4]` | **89.97%** `[87.5, 92.3]` | 94.90% `[93.0, 96.4]` | ₹98.5 Lac |
| **Pune** | 432 | 81.48% `[77.6, 85.1]` | **90.97%** `[88.2, 93.5]` | 96.30% `[94.4, 97.7]` | ₹81.7 Lac |
| **Nagpur** | 63 | 77.78% `[66.7, 87.3]` | **90.48%** `[82.5, 96.8]` | 95.24% `[89.2, 100.0]` | ₹51.9 Lac |
| **Mumbai** | 183 | **71.58%** `[65.0, 78.3]` | **`77.60%`** `[71.4, 83.9]` | **83.61%** `[77.5, 89.2]` | ₹2.54 Cr |

> [!WARNING]
> **Critical Heteroscedasticity Finding (Mumbai Undercoverage):** While pooled marginal coverage hits every nominal target, **Mumbai consistently undercovers** (`77.6%` at nominal `90%`, `83.6%` at nominal `95%`) because unobserved micro-locality drives far greater price dispersion in Mumbai (`RMSE_log = 0.452`). Pooled split conformal **does NOT guarantee city-conditional coverage**. For future v2 (on a new independent calibration set), test **normalized residual conformal** or city-aware scaling — do **NOT** recalibrate on this test set.
