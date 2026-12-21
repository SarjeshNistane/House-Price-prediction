"""Group-aware split conformal interval builder & city-specific coverage notices."""

from __future__ import annotations

import math
from typing import Dict

import numpy as np

from backend.app.core.exceptions import UnsupportedIntervalError
from backend.app.schemas.prediction import IntervalResult
from backend.app.services.model_loader import ModelBundle

CITY_COVERAGE_NOTICES: Dict[str, str] = {
    "Bangalore": (
        "Historical independent test coverage at 90% nominal was 89.97% (n=588, 95% CI [87.48%, 92.25%]). "
        "Pooled conformal calibration does not guarantee coverage for every individual property."
    ),
    "Pune": (
        "Historical independent test coverage at 90% nominal was 90.97% (n=432, 95% CI [88.17%, 93.49%]). "
        "Pooled conformal calibration does not guarantee coverage for every individual property."
    ),
    "Mumbai": (
        "WARNING: Pooled interval materially UNDERCOVERED in Mumbai during independent evaluation "
        "(77.60% observed at 90% nominal, n=183, 95% CI [71.35%, 83.89%]) due to high intra-city "
        "price dispersion and unobserved micro-locality premiums. Do NOT assume 90% Mumbai coverage."
    ),
    "Nagpur": (
        "WARNING: Low-sample city (n=53 calibration rows, n=63 independent test rows, test R2=0.176). "
        "Observed 90% nominal coverage was 90.48% with a very wide CI [82.54%, 96.83%]. Interpret cautiously."
    ),
}


def format_inr_display(amount_inr: float) -> str:
    if amount_inr >= 1e7:
        return f"₹{amount_inr / 1e7:.2f} Cr"
    return f"₹{amount_inr / 1e5:.2f} Lac"


def finite_sample_rank_quantile(scores: np.ndarray, nominal_coverage: float) -> float:
    """Exact finite-sample order statistic: k = ceil((n + 1) * coverage)."""
    s = np.sort(np.asarray(scores, dtype=float))
    n = len(s)
    k = math.ceil((n + 1) * nominal_coverage)
    if k > n:
        return float("inf")
    return float(s[max(k - 1, 0)])


def build_interval(pred_log: float, level: int, bundle: ModelBundle) -> IntervalResult:
    quantiles = bundle.metadata.get("quantiles_log_group_max", {})
    key = str(level)
    if key not in quantiles:
        raise UnsupportedIntervalError(
            f"Unsupported interval_level={level}. Supported levels: 80, 90, 95."
        )
    q = float(quantiles[key])
    lo_inr = max(float(np.expm1(pred_log - q)), 0.0)
    hi_inr = max(float(np.expm1(pred_log + q)), lo_inr)
    return IntervalResult(
        nominal_coverage_pct=level,
        quantile_log=round(q, 4),
        lower_inr=round(lo_inr, 2),
        upper_inr=round(hi_inr, 2),
        lower_display=format_inr_display(lo_inr),
        upper_display=format_inr_display(hi_inr),
        width_inr=round(hi_inr - lo_inr, 2),
        is_city_conditional_guarantee=False,
    )


def get_city_notice(city: str) -> str:
    return CITY_COVERAGE_NOTICES.get(
        city,
        "No independent city-level coverage evidence is available for this city.",
    )
