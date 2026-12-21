"""EstateIQ - Task 04 Validation Tests for Modeling Pipeline & Leakage Prevention."""

import sys
import unittest
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import train_baseline as tb  # noqa: E402


class TestModelingIntegrity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.df = pd.read_csv(ROOT / "data" / "processed" / "estateiq_training_ready.csv")
        cls.cleaned = pd.read_csv(ROOT / "data" / "processed" / "estateiq_cleaned.csv")
        cls.manifest = pd.read_csv(ROOT / "reports" / "modeling" / "split_manifest.csv")
        cls.comp = pd.read_csv(ROOT / "reports" / "modeling" / "model_comparison.csv")
        cls.city_cv = pd.read_csv(ROOT / "reports" / "modeling" / "city_wise_cv_results.csv")
        cls.abl = pd.read_csv(ROOT / "reports" / "modeling" / "ablation_results.csv")

    def test_target_leakage_prevention(self):
        feat_cols = tb.CORE_NUM_FEATURES + tb.CORE_BIN_FEATURES + tb.CORE_CAT_FEATURES
        self.assertTrue(tb.FORBIDDEN_COLS.isdisjoint(feat_cols))
        self.assertEqual(len(feat_cols), 16)

    def test_log_target_and_inverse_transform(self):
        self.assertTrue(np.allclose(self.df["log1p_amount_inr"], np.log1p(self.df["amount_inr"]), atol=1e-6))
        self.assertTrue(np.allclose(np.expm1(self.df["log1p_amount_inr"]), self.df["amount_inr"], rtol=1e-5))

    def test_group_separation_dev_vs_test(self):
        dev_g = set(self.manifest.loc[self.manifest["partition"] == "dev", "group_id"])
        test_g = set(self.manifest.loc[self.manifest["partition"] == "test", "group_id"])
        self.assertTrue(dev_g.isdisjoint(test_g), "Group leaked across dev and test!")

    def test_group_separation_across_cv_folds(self):
        dev_m = self.manifest[self.manifest["partition"] == "dev"]
        fold_per_group = dev_m.groupby("group_id")["cv_fold"].nunique()
        self.assertTrue((fold_per_group == 1).all(), "Group split across multiple CV folds!")

    def test_all_cities_present_in_partitions_and_folds(self):
        expected = {"Bangalore", "Pune", "Mumbai", "Nagpur"}
        self.assertEqual(set(self.manifest.loc[self.manifest["partition"] == "dev", "city"].unique()), expected)
        self.assertEqual(set(self.manifest.loc[self.manifest["partition"] == "test", "city"].unique()), expected)
        dev_m = self.manifest[self.manifest["partition"] == "dev"]
        for fold in range(5):
            self.assertEqual(set(dev_m.loc[dev_m["cv_fold"] == fold, "city"].unique()), expected)

    def test_near_duplicate_groups_never_split(self):
        elig = self.cleaned[self.cleaned["training_eligible"] == 1].reset_index(drop=True)
        elig["near_key"] = (
            elig["city"].astype(str) + "||"
            + elig["title_raw"].astype(str) + "||"
            + elig["area_sqft"].astype(str) + "||"
            + elig["amount_inr"].astype(str)
        )
        elig["partition"] = self.manifest["partition"].to_numpy()
        elig["cv_fold"] = self.manifest["cv_fold"].to_numpy()
        self.assertTrue((elig.groupby("near_key")["partition"].nunique() == 1).all())
        self.assertTrue((elig.groupby("near_key")["cv_fold"].nunique() == 1).all())

    def test_model_comparison_metrics_valid(self):
        self.assertGreaterEqual(len(self.comp), 7)
        self.assertTrue(self.comp["rmse_log_mean"].notna().all())
        self.assertTrue((self.comp["rmse_log_mean"] > 0).all())
        self.assertTrue(np.isfinite(self.comp["r2_log_mean"]).all())

    def test_city_wise_cv_covers_all_cities(self):
        expected = {"Bangalore", "Pune", "Mumbai", "Nagpur"}
        self.assertEqual(set(self.city_cv["city"].unique()), expected)

    def test_ablation_experiments_complete(self):
        expected_exps = {
            "A_core_features",
            "B_plus_floor_ratio",
            "C_plus_parking_invalid_flag",
            "D_plus_property_type",
            "E_without_area_type",
            "F_without_40k_sqft_anomaly",
        }
        self.assertEqual(set(self.abl["experiment"].unique()), expected_exps)

    def test_serialization_unseen_category_and_missing_handling(self):
        pipe_path = ROOT / "models" / "experiments" / "HistGradientBoostingRegressor.joblib"
        self.assertTrue(pipe_path.exists())
        pipe = joblib.load(pipe_path)
        sample = pd.DataFrame([{
            "area_sqft": 1200.0,
            "bhk": 2.0,
            "bathroom_num": np.nan,
            "balcony_num": np.nan,
            "floor_num": 5.0,
            "total_floors": 10.0,
            "parking_covered": np.nan,
            "overlooking_park": 1,
            "overlooking_pool": 0,
            "overlooking_main_road": 0,
            "city": "Pune",
            "area_type": "carpet",
            "furnishing": "Unknown_Brand_New_Val",
            "transaction": "Resale",
            "facing": "East",
            "ownership": "Freehold",
        }])
        pred = pipe.predict(sample)
        self.assertEqual(len(pred), 1)
        self.assertTrue(np.isfinite(pred[0]))
        inr_pred = float(np.expm1(pred[0]))
        self.assertGreater(inr_pred, 500_000.0)
        self.assertLess(inr_pred, 500_000_000.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
