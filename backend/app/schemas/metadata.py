"""Pydantic schemas for health and metadata endpoints."""

from __future__ import annotations

from typing import Dict, List, Optional

from pydantic import BaseModel


class HealthResponse(BaseModel):
    api_status: str
    model_loaded: bool
    model_ready: bool
    conformal_ready: bool
    explanation_ready: bool
    full_prediction_service_ready: bool
    model_version: Optional[str] = None
    artifact_available: bool


class MetadataResponse(BaseModel):
    model_name: str
    model_version: str
    calibration_version: str
    calibration_method: str
    conformity_score: str
    target: str
    target_transformation: str
    supported_cities: List[str]
    supported_interval_levels: List[int]
    feature_schema: Dict[str, List[str]]
    known_categories: Dict[str, List[str]]
    fit_rows: int
    cal_rows: int
    cal_groups: int
    cal_city_counts: Dict[str, int]
    dataset_type: str
    intended_prediction_target: str
    dataset_limitation_notice: str
    limitations: List[str]
