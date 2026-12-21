"""Centralized startup loader for the coherent EstateIQ conformal serving bundle.

Ensures point predictions, conformal intervals, AND SHAP explanations all run
on the EXACT same fitted estimator (Task 06 conformal model v1.0.0-conformal).
Never overwrites, retrains, or touches Task 05 or Task 06 artifacts.
"""

from __future__ import annotations

import json
import logging
import sys
from dataclasses import dataclass, field
from typing import Dict, List, Optional

import joblib
import shap

from backend.app.core.config import REPO_ROOT, Settings

# Allow reusing existing src/ modules without duplicating logic
SRC_DIR = str(REPO_ROOT / "src")
if SRC_DIR not in sys.path:
    sys.path.insert(0, SRC_DIR)

logger = logging.getLogger("estateiq.model_loader")

EXPECTED_NUM_COLS = [
    "area_sqft",
    "bhk",
    "bathroom_num",
    "balcony_num",
    "floor_num",
    "total_floors",
    "parking_covered",
]
EXPECTED_BIN_COLS = [
    "overlooking_park",
    "overlooking_pool",
    "overlooking_main_road",
]
EXPECTED_CAT_COLS = [
    "city",
    "area_type",
    "furnishing",
    "transaction",
    "facing",
    "ownership",
]
EXPECTED_FEATURE_ORDER = EXPECTED_NUM_COLS + EXPECTED_BIN_COLS + EXPECTED_CAT_COLS


@dataclass
class ModelBundle:
    pipeline: object = None
    preprocessor: object = None
    estimator: object = None
    explainer: object = None
    metadata: Dict[str, object] = field(default_factory=dict)
    feature_names_out: List[str] = field(default_factory=list)
    transformed_to_original: List[str] = field(default_factory=list)
    shap_base_value: Optional[float] = None
    artifact_available: bool = False
    model_loaded: bool = False
    conformal_ready: bool = False
    explanation_ready: bool = False
    load_error: Optional[str] = None

    @property
    def model_ready(self) -> bool:
        return self.model_loaded and self.pipeline is not None

    @property
    def full_prediction_service_ready(self) -> bool:
        return self.model_ready and self.conformal_ready

    @property
    def model_version(self) -> Optional[str]:
        return str(self.metadata.get("model_version")) if self.metadata else None


def map_transformed_feature(col_name: str) -> str:
    if col_name.startswith("num__missingindicator_"):
        return col_name[len("num__missingindicator_") :]
    if col_name.startswith("num__"):
        return col_name[len("num__") :]
    if col_name.startswith("bin__"):
        return col_name[len("bin__") :]
    if col_name.startswith("cat__"):
        rest = col_name[len("cat__") :]
        for cat in sorted(EXPECTED_CAT_COLS, key=len, reverse=True):
            if rest.startswith(cat + "_"):
                return cat
        return rest
    return col_name


def load_model_bundle(cfg: Settings) -> ModelBundle:
    """Load and verify the conformal model bundle + matching SHAP TreeExplainer."""
    bundle = ModelBundle()
    if not cfg.conformal_model_path.exists() or not cfg.conformal_meta_path.exists():
        bundle.artifact_available = False
        bundle.load_error = "Configured conformal model or metadata artifact is missing."
        logger.warning(bundle.load_error)
        return bundle

    bundle.artifact_available = True
    try:
        with open(cfg.conformal_meta_path, encoding="utf-8") as f:
            meta = json.load(f)

        pipe = joblib.load(cfg.conformal_model_path)
        pre = pipe.named_steps["pre"]
        est = pipe.named_steps["model"]
        feat_out = list(pre.get_feature_names_out())
        orig_map = [map_transformed_feature(fn) for fn in feat_out]

        bundle.metadata = meta
        bundle.pipeline = pipe
        bundle.preprocessor = pre
        bundle.estimator = est
        bundle.feature_names_out = feat_out
        bundle.transformed_to_original = orig_map
        bundle.model_loaded = True

        # Verify conformal quantiles exist for 80, 90, 95
        quantiles = meta.get("quantiles_log_group_max", {})
        if all(str(lvl) in quantiles for lvl in cfg.supported_interval_levels):
            bundle.conformal_ready = True
        else:
            logger.warning("Conformal metadata missing one or more required quantile levels.")

        # Initialize SHAP TreeExplainer bound strictly to the SAME conformal estimator
        try:
            explainer = shap.TreeExplainer(est)
            exp_val = explainer.expected_value
            bundle.shap_base_value = float(exp_val[0] if hasattr(exp_val, "__len__") else exp_val)
            bundle.explainer = explainer
            bundle.explanation_ready = True
        except Exception as exc:
            bundle.explanation_ready = False
            logger.warning("SHAP TreeExplainer initialization failed: %s", exc)

        logger.info(
            "Loaded EstateIQ conformal bundle version=%s model_ready=%s conformal_ready=%s shap_ready=%s",
            bundle.model_version,
            bundle.model_ready,
            bundle.conformal_ready,
            bundle.explanation_ready,
        )
    except Exception as exc:
        bundle.load_error = f"Failed to load conformal bundle: {exc}"
        logger.exception(bundle.load_error)

    return bundle
