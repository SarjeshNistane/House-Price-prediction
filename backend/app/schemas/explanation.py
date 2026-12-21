"""Pydantic schemas for local SHAP explanations."""

from __future__ import annotations

from typing import Any, List

from pydantic import BaseModel


class FeatureContribution(BaseModel):
    feature: str
    value: Any
    shap_log_contribution: float
    direction: str


class ExplanationResponse(BaseModel):
    city: str
    model_name: str
    model_version: str
    explanation_method: str
    output_space: str = "log1p_amount_inr"
    base_value_log: float
    predicted_log_price: float
    estimated_price_inr: float
    sum_grouped_shap_log: float
    additivity_error: float
    contributions: List[FeatureContribution]
    positive_contributions: List[FeatureContribution]
    negative_contributions: List[FeatureContribution]
    top_contributors: List[FeatureContribution]
    interpretation_notice: str
    dataset_limitation_notice: str
