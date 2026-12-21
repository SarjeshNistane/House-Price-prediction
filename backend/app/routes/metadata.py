"""Model metadata endpoint."""

from fastapi import APIRouter, Request

from backend.app.core.config import DATASET_LIMITATION_NOTICE
from backend.app.core.exceptions import ModelNotReadyError
from backend.app.schemas.metadata import MetadataResponse
from backend.app.services.model_loader import (
    EXPECTED_BIN_COLS,
    EXPECTED_CAT_COLS,
    EXPECTED_NUM_COLS,
)

router = APIRouter(tags=["Metadata"])


@router.get("/metadata", response_model=MetadataResponse)
def get_metadata(request: Request) -> MetadataResponse:
    bundle = request.app.state.bundle
    cfg = request.app.state.settings
    if not bundle.model_ready:
        raise ModelNotReadyError(bundle.load_error or "Model metadata unavailable.")

    meta = bundle.metadata
    known_cats = meta.get("extrapolation_profile", {}).get("known_categories", {})
    return MetadataResponse(
        model_name=str(meta.get("model_name", "HistGradientBoostingRegressor")),
        model_version=str(bundle.model_version),
        calibration_version=str(bundle.model_version),
        calibration_method=str(meta.get("calibration_method", "")),
        conformity_score=str(meta.get("conformity_score", "")),
        target="log1p_amount_inr",
        target_transformation="y = log1p(amount_inr); inverse = max(expm1(y_hat), 0)",
        supported_cities=list(cfg.supported_cities),
        supported_interval_levels=list(cfg.supported_interval_levels),
        feature_schema={
            "numeric": EXPECTED_NUM_COLS,
            "binary": EXPECTED_BIN_COLS,
            "categorical": EXPECTED_CAT_COLS,
        },
        known_categories=known_cats,
        fit_rows=int(meta.get("fit_rows", 0)),
        cal_rows=int(meta.get("cal_rows", 0)),
        cal_groups=int(meta.get("cal_groups", 0)),
        cal_city_counts=dict(meta.get("cal_city_counts", {})),
        dataset_type="Historical scraped residential flat/apartment asking-price listings (India)",
        intended_prediction_target="Historical listing asking price in INR (not verified transaction value)",
        dataset_limitation_notice=DATASET_LIMITATION_NOTICE,
        limitations=[
            "No verified listing observation timestamps or transaction dates.",
            "No micro-locality, PIN code, or geographic coordinate features.",
            "Pooled conformal intervals materially undercovered in Mumbai (77.60% at 90% nominal).",
            "Nagpur has limited calibration (n=53) and test (n=63) samples with low test R2 (0.176).",
            "Scope limited to residential flats/apartments in Bangalore, Pune, Mumbai, and Nagpur.",
        ],
    )
