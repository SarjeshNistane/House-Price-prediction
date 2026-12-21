"""Local SHAP explanation service strictly coupled to the conformal serving estimator."""

from __future__ import annotations

from collections import defaultdict
from typing import List

import numpy as np
import pandas as pd

from backend.app.core.config import DATASET_LIMITATION_NOTICE, SHAP_INTERPRETATION_NOTICE
from backend.app.core.exceptions import (
    ExplanationError,
    ExplanationUnavailableError,
    ModelNotReadyError,
)
from backend.app.schemas.explanation import ExplanationResponse, FeatureContribution
from backend.app.schemas.property import PropertyInput
from backend.app.services.model_loader import EXPECTED_FEATURE_ORDER, ModelBundle


def explain_single(prop: PropertyInput, bundle: ModelBundle) -> ExplanationResponse:
    if not bundle.model_ready:
        raise ModelNotReadyError(bundle.load_error or "Model bundle is not ready.")
    if not bundle.explanation_ready or bundle.explainer is None:
        raise ExplanationUnavailableError("SHAP explainer is not initialized for the serving model.")

    try:
        row_dict = prop.to_model_row()
        X = pd.DataFrame([row_dict], columns=EXPECTED_FEATURE_ORDER)
        X_trans = bundle.preprocessor.transform(X)
        pred_log = float(bundle.pipeline.predict(X)[0])

        raw_sv = bundle.explainer.shap_values(X_trans)
        sv = np.asarray(raw_sv, dtype=float).reshape(-1)
        base_val = float(bundle.shap_base_value)

        # Aggregate encoded SHAP values back to the 16 original feature groups (additive!)
        grouped = defaultdict(float)
        for val, orig_name in zip(sv, bundle.transformed_to_original):
            grouped[orig_name] += float(val)

        contribs: List[FeatureContribution] = []
        for feat in EXPECTED_FEATURE_ORDER:
            s_val = float(grouped.get(feat, 0.0))
            direction = "positive" if s_val > 1e-6 else ("negative" if s_val < -1e-6 else "neutral")
            contribs.append(
                FeatureContribution(
                    feature=feat,
                    value=row_dict.get(feat),
                    shap_log_contribution=round(s_val, 6),
                    direction=direction,
                )
            )

        sum_shap = float(sum(grouped.values()))
        add_err = abs(base_val + sum_shap - pred_log)
        pos = sorted([c for c in contribs if c.shap_log_contribution > 0], key=lambda c: c.shap_log_contribution, reverse=True)
        neg = sorted([c for c in contribs if c.shap_log_contribution < 0], key=lambda c: c.shap_log_contribution)
        top = sorted(contribs, key=lambda c: abs(c.shap_log_contribution), reverse=True)[:6]

        return ExplanationResponse(
            city=prop.city,
            model_name=str(bundle.metadata.get("model_name", "HistGradientBoostingRegressor")),
            model_version=str(bundle.model_version),
            explanation_method="TreeExplainer (grouped over 16 original features, conformal serving estimator)",
            base_value_log=round(base_val, 6),
            predicted_log_price=round(pred_log, 6),
            estimated_price_inr=round(max(float(np.expm1(pred_log)), 0.0), 2),
            sum_grouped_shap_log=round(sum_shap, 6),
            additivity_error=round(add_err, 8),
            contributions=contribs,
            positive_contributions=pos,
            negative_contributions=neg,
            top_contributors=top,
            interpretation_notice=SHAP_INTERPRETATION_NOTICE,
            dataset_limitation_notice=DATASET_LIMITATION_NOTICE,
        )
    except (ModelNotReadyError, ExplanationUnavailableError, ExplanationError):
        raise
    except Exception as exc:
        raise ExplanationError(f"SHAP computation failed: {exc}") from exc
