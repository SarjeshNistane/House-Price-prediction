"""Thin wrapper reusing existing src/extrapolation.py (zero duplicated logic)."""

from __future__ import annotations

import sys

from backend.app.core.config import REPO_ROOT
from backend.app.schemas.prediction import WarningSummary
from backend.app.services.conformal_service import get_city_notice
from backend.app.services.model_loader import ModelBundle

_SRC_DIR = str(REPO_ROOT / "src")
if _SRC_DIR not in sys.path:
    sys.path.insert(0, _SRC_DIR)

import extrapolation as ext  # noqa: E402


def evaluate_warnings(row_dict: dict, bundle: ModelBundle) -> WarningSummary:
    profile = bundle.metadata.get("extrapolation_profile")
    city = str(row_dict.get("city", ""))
    if profile:
        raw = ext.assess_property_warnings(row_dict, profile)
    else:
        raw = {
            "has_warnings": False,
            "invalid_input": [],
            "unsupported_category": [],
            "unseen_combination": [],
            "out_of_range_numeric": [],
            "high_uncertainty_warning": [],
        }

    return WarningSummary(
        has_warnings=bool(raw["has_warnings"] or city in {"Mumbai", "Nagpur"}),
        invalid_input=list(raw["invalid_input"]),
        unsupported_category=list(raw["unsupported_category"]),
        unseen_combination=list(raw["unseen_combination"]),
        out_of_range_numeric=list(raw["out_of_range_numeric"]),
        high_uncertainty_warning=list(raw["high_uncertainty_warning"]),
        city_uncertainty_notice=get_city_notice(city),
    )
