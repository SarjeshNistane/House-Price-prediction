"""Pydantic response schemas for single and batch predictions."""

from __future__ import annotations

from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class IntervalResult(BaseModel):
    nominal_coverage_pct: int
    quantile_log: float
    lower_inr: float = Field(..., ge=0)
    upper_inr: float = Field(..., ge=0)
    lower_display: str
    upper_display: str
    width_inr: float = Field(..., ge=0)
    is_city_conditional_guarantee: bool = False


class WarningSummary(BaseModel):
    has_warnings: bool
    invalid_input: List[str]
    unsupported_category: List[str]
    unseen_combination: List[str]
    out_of_range_numeric: List[str]
    high_uncertainty_warning: List[str]
    city_uncertainty_notice: str


class PredictionResponse(BaseModel):
    city: str
    estimated_price_inr: float = Field(..., ge=0)
    estimated_price_lakh: float = Field(..., ge=0)
    estimated_price_crore: float = Field(..., ge=0)
    estimated_price_display: str
    predicted_log_price: float
    estimate_interpretation: str
    selected_interval_level: int
    prediction_interval: IntervalResult
    all_intervals: Dict[str, IntervalResult]
    model_name: str
    model_version: str
    calibration_version: str
    calibration_method: str
    warnings: WarningSummary
    dataset_limitation_notice: str


class BatchItemResult(BaseModel):
    index: int
    valid: bool
    prediction: Optional[PredictionResponse] = None
    error: Optional[str] = None


class BatchPredictionResponse(BaseModel):
    total_records: int
    valid_count: int
    invalid_count: int
    selected_interval_level: int
    model_name: str
    model_version: str
    calibration_version: str
    results: List[BatchItemResult]
    dataset_limitation_notice: str
