"""EstateIQ - Task 05 Automated Validation & Integrity Tests."""

import json
import sys
import unittest
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import evaluate_and_validate as ev  # noqa: E402
import train_baseline as tb  # noqa: E402


class TestTask05Validation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.df = pd.read_csv(tb.TRAIN_PATH)
        cls.manifest = pd.read_csv(tb.REPORT_DIR / "split_manifest.csv")
        cls.test_manifest = pd.read_csv(ev.VAL_DIR / "test_manifest.csv")
        cls.city_test = pd.read_csv(ev.VAL_DIR / "city_wise_test_metrics.csv")
        cls.cv_comp = pd.read_csv(ev.VAL_DIR / "cv_comparison.csv")
        cls.paired = pd.read_csv(ev.VAL_DIR / "paired_model_comparison.csv")
        with open(ev.VAL_DIR / "test_metrics.json", encoding="utf-8") as f:
            cls.test_metrics = json.load(f)
        with open(ev.FINAL_MODEL_DIR / "model_metadata.json", encoding="utf-8") as f:
            cls.meta = json.load(f)

    def test_test_set_isolation_and_count(self):
        dev_g = set(self.manifest.loc[self.manifest["partition"] == "dev", "group_id"])
        test_g = set(self.manifest.loc[self.manifest["partition"] == "test", "group_id"])
        self.assertTrue(dev_g.isdisjoint(test_g))
        self.assertEqual(len(self.test_manifest), 1266)
        self.assertEqual(self.test_metrics["n_obs"], 1266)

    def test_final_model_serialization_and_finite_preds(self):
        pipe_path = ev.FINAL_MODEL_DIR / "estateiq_v1_model.joblib"
        self.assertTrue(pipe_path.exists())
        pipe = joblib.load(pipe_path)
        sample = self.df[ev.FEAT_COLS].head(25)
        preds = pipe.predict(sample)
        self.assertEqual(len(preds), 25)
        self.assertTrue(np.all(np.isfinite(preds)))
        self.assertTrue(np.all(np.expm1(preds) > 0))

    def test_metric_calculation_helpers(self):
        y_true = np.log1p(np.array([100.0, 200.0, 300.0]))
        y_pred = np.log1p(np.array([110.0, 180.0, 330.0]))
        m = ev.calc_metrics(y_true, y_pred)
        self.assertAlmostEqual(m["wape_pct"], (10 + 20 + 30) / 600 * 100.0, places=5)
        self.assertAlmostEqual(m["pct_within_20pct_rel_err"], 100.0, places=5)
        self.assertAlmostEqual(m["mae_inr"], 20.0, places=4)

    def test_group_bootstrap_ci_validity(self):
        y_t = self.test_manifest["actual_log"].to_numpy()
        y_p = self.test_manifest["pred_log"].to_numpy()
        g = self.test_manifest["group_id"].to_numpy()
        ci = ev.group_bootstrap_ci(y_t, y_p, g, n_boot=100, seed=42)
        lo, hi = ci["wape_pct_ci95"]
        self.assertLessEqual(lo, hi)
        self.assertGreater(lo, 0.0)
        self.assertLess(hi, 100.0)

    def test_city_wise_test_metrics_complete(self):
        expected = {"Bangalore", "Pune", "Mumbai", "Nagpur"}
        self.assertEqual(set(self.city_test["city"].unique()), expected)
        self.assertEqual(int(self.city_test["n_obs"].sum()), 1266)

    def test_extrapolation_detection_logic(self):
        dev_mask = (self.manifest["partition"] == "dev").to_numpy()
        df_dev = self.df.iloc[dev_mask]
        extreme = df_dev[ev.FEAT_COLS].iloc[[0]].copy()
        extreme["area_sqft"] = 999999.0
        res = ev.detect_extrapolation(df_dev, extreme)
        self.assertEqual(int(res["is_out_of_range"].iloc[0]), 1)
        self.assertIn("area_sqft", res["extrapolation_reason"].iloc[0])

    def test_reports_and_metadata_present(self):
        self.assertGreaterEqual(len(self.cv_comp), 20)
        self.assertEqual(len(self.paired), 5)
        self.assertEqual(self.meta["model_version"], "1.0.0")
        for fn in ["residual_analysis.csv", "prediction_error_summary.csv"]:
            self.assertTrue((ev.VAL_DIR / fn).exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
