"""Single and batch prediction service backed strictly by the conformal bundle."""

from __future__ import annotations

from typing import List

import numpy as np
import pandas as pd
from pydantic import ValidationError

from backend.app.core.config import DATASET_LIMITATION_NOTICE, Settings
from backend.app.core.exceptions import ModelNotReadyError, UnsupportedIntervalError
from backend.app.schemas.prediction import (
    BatchItemResult,
    BatchPredictionResponse,
    PredictionResponse,
)
from backend.app.schemas.property import PropertyInput
from backend.app.services.conformal_service import build_interval, format_inr_display
from backend.app.services.extrapolation_service import evaluate_warnings
from backend.app.services.model_loader import EXPECTED_FEATURE_ORDER, ModelBundle


def _ensure_ready(bundle: ModelBundle) -> None:
    if not bundle.full_prediction_service_ready:
        raise ModelNotReadyError(bundle.load_error or "Conformal model bundle is not ready.")


def predict_single(
    prop: PropertyInput,
    interval_level: int,
    bundle: ModelBundle,
    cfg: Settings,
) -> PredictionResponse:
    _ensure_ready(bundle)
    if interval_level not in cfg.supported_interval_levels:
        raise UnsupportedIntervalError(
            f"Unsupported interval_level={interval_level}. Supported levels: {list(cfg.supported_interval_levels)}."
        )

    row_dict = prop.to_model_row()
    X = pd.DataFrame([row_dict], columns=EXPECTED_FEATURE_ORDER)
    pred_log = float(bundle.pipeline.predict(X)[0])
    if not np.isfinite(pred_log):
        raise ValueError("Model produced a non-finite prediction.")

    pred_inr = max(float(np.expm1(pred_log)), 0.0)
    all_intervals = {
        str(lvl): build_interval(pred_log, lvl, bundle)
        for lvl in cfg.supported_interval_levels
    }
    selected = all_intervals[str(interval_level)]
    warnings = evaluate_warnings(row_dict, bundle)

    return PredictionResponse(
        city=prop.city,
        estimated_price_inr=round(pred_inr, 2),
        estimated_price_lakh=round(pred_inr / 1e5, 2),
        estimated_price_crore=round(pred_inr / 1e7, 4),
        estimated_price_display=format_inr_display(pred_inr),
        predicted_log_price=round(pred_log, 4),
        estimate_interpretation=(
            "Direct expm1(predicted_log_price) conditional central (geometric-mean / median) "
            "asking-price estimate; not the arithmetic mean or a verified transaction value."
        ),
        selected_interval_level=interval_level,
        prediction_interval=selected,
        all_intervals=all_intervals,
        model_name=str(bundle.metadata.get("model_name", "HistGradientBoostingRegressor")),
        model_version=str(bundle.model_version),
        calibration_version=str(bundle.model_version),
        calibration_method=str(bundle.metadata.get("calibration_method", "")),
        warnings=warnings,
        dataset_limitation_notice=DATASET_LIMITATION_NOTICE,
    )


def predict_batch(
    raw_items: List[dict],
    interval_level: int,
    bundle: ModelBundle,
    cfg: Settings,
) -> BatchPredictionResponse:
    _ensure_ready(bundle)
    if interval_level not in cfg.supported_interval_levels:
        raise UnsupportedIntervalError(
            f"Unsupported interval_level={interval_level}. Supported levels: {list(cfg.supported_interval_levels)}."
        )

    results: List[BatchItemResult] = []
    valid_count = 0
    invalid_count = 0

    for idx, item in enumerate(raw_items):
        try:
            prop = PropertyInput.model_validate(item)
            pred = predict_single(prop, interval_level, bundle, cfg)
            results.append(BatchItemResult(index=idx, valid=True, prediction=pred))
            valid_count += 1
        except (ValidationError, ValueError) as exc:
            invalid_count += 1
            msg = "; ".join(
                f"{'.'.join(str(p) for p in err['loc'])}: {err['msg']}"
                for err in exc.errors()
            ) if isinstance(exc, ValidationError) else str(exc)
            results.append(BatchItemResult(index=idx, valid=False, error=msg))

    return BatchPredictionResponse(
        total_records=len(raw_items),
        valid_count=valid_count,
        invalid_count=invalid_count,
        selected_interval_level=interval_level,
        model_name=str(bundle.metadata.get("model_name", "HistGradientBoostingRegressor")),
        model_version=str(bundle.model_version),
        calibration_version=str(bundle.model_version),
        results=results,
        dataset_limitation_notice=DATASET_LIMITATION_NOTICE,
    )
