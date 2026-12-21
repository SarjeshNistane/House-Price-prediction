"""EstateIQ - Task 06 Automated Tests: SHAP Explainability, Conformal Intervals & Extrapolation."""

import json
import sys
import unittest
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import explain_and_calibrate as ec  # noqa: E402
import extrapolation as ext  # noqa: E402
import train_baseline as tb  # noqa: E402


class TestSHAPAndMapping(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.global_df = pd.read_csv(ec.XAI_DIR / "shap_global_summary.csv")
        cls.enc_df = pd.read_csv(ec.XAI_DIR / "shap_feature_contributions.csv")
        cls.local_df = pd.read_csv(ec.XAI_DIR / "local_explanation_examples.csv")

    def test_feature_mapping_logic(self):
        self.assertEqual(ec.map_transformed_to_original("num__area_sqft"), "area_sqft")
        self.assertEqual(ec.map_transformed_to_original("num__missingindicator_balcony_num"), "balcony_num")
        self.assertEqual(ec.map_transformed_to_original("bin__overlooking_park"), "overlooking_park")
        self.assertEqual(ec.map_transformed_to_original("cat__city_Mumbai"), "city")
        self.assertEqual(ec.map_transformed_to_original("cat__area_type_carpet"), "area_type")

    def test_no_target_or_id_in_shap(self):
        forbidden = {"amount_inr", "log1p_amount_inr", "Price (in rupees)", "Index", "Description", "group_id"}
        self.assertTrue(forbidden.isdisjoint(set(self.global_df["feature"])))
        self.assertTrue(forbidden.isdisjoint(set(self.enc_df["original_feature"])))

    def test_local_shap_additivity_and_cities(self):
        self.assertEqual(set(self.local_df["city"]), {"Bangalore", "Pune", "Mumbai", "Nagpur"})
        self.assertTrue((self.local_df["additivity_error"] < 1e-3).all())


class TestConformalAndExtrapolation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with open(ec.CONFORMAL_META_PATH, encoding="utf-8") as f:
            cls.meta = json.load(f)
        cls.metrics = pd.read_csv(ec.UNC_DIR / "prediction_interval_metrics.csv")
        cls.city_cov = pd.read_csv(ec.UNC_DIR / "city_wise_interval_coverage.csv")
        cls.conf_pipe = joblib.load(ec.CONFORMAL_MODEL_PATH)
        cls.df = pd.read_csv(tb.TRAIN_PATH)

    def test_conformal_artifact_separate_from_locked(self):
        self.assertTrue(ec.LOCKED_MODEL_PATH.exists())
        self.assertTrue(ec.CONFORMAL_MODEL_PATH.exists())
        self.assertNotEqual(ec.LOCKED_MODEL_PATH.resolve(), ec.CONFORMAL_MODEL_PATH.resolve())
        self.assertEqual(self.meta["model_version"], "1.0.0-conformal")

    def test_finite_sample_quantile_monotonicity(self):
        qs = self.meta["quantiles_log_group_max"]
        self.assertLessEqual(qs["80"], qs["90"])
        self.assertLessEqual(qs["90"], qs["95"])
        self.assertGreater(qs["80"], 0.0)

    def test_interval_ordering_and_nonnegative_bounds(self):
        sample = self.df[ec.FEAT_COLS].head(20)
        pred_log = self.conf_pipe.predict(sample)
        self.assertTrue(np.all(np.isfinite(pred_log)))
        q90 = self.meta["quantiles_log_group_max"]["90"]
        lo_inr = np.maximum(np.expm1(pred_log - q90), 0.0)
        mid_inr = np.expm1(pred_log)
        hi_inr = np.expm1(pred_log + q90)
        self.assertTrue(np.all(lo_inr >= 0.0))
        self.assertTrue(np.all(lo_inr <= mid_inr))
        self.assertTrue(np.all(mid_inr <= hi_inr))

    def test_coverage_metrics_complete(self):
        self.assertEqual(set(self.metrics["nominal_coverage_pct"]), {80, 90, 95})
        self.assertEqual(set(self.city_cov["city"]), {"Bangalore", "Pune", "Mumbai", "Nagpur"})

    def test_extrapolation_warning_tiers(self):
        profile = self.meta["extrapolation_profile"]
        bad = {
            "city": "Chennai",
            "area_sqft": -50,
            "area_type": "carpet",
            "bhk": 2.0,
        }
        w = ext.assess_property_warnings(bad, profile)
        self.assertTrue(w["has_warnings"])
        self.assertTrue(len(w["invalid_input"]) >= 1)
        self.assertTrue(len(w["unsupported_category"]) >= 1)

        nagpur_row = self.df[self.df["city"] == "Nagpur"][ec.FEAT_COLS].iloc[0].to_dict()
        wn = ext.assess_property_warnings(nagpur_row, profile)
        self.assertTrue(any("Nagpur" in msg for msg in wn["high_uncertainty_warning"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
