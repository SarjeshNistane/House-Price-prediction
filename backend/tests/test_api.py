"""Comprehensive FastAPI backend tests for EstateIQ Task 07."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

from backend.app.core.config import Settings  # noqa: E402
from backend.app.main import app, create_app  # noqa: E402

SAMPLE_PUNE = {
    "city": "Pune",
    "area_type": "carpet",
    "area_sqft": 950.0,
    "bhk": 2.0,
    "bathroom_num": 2.0,
    "balcony_num": 1.0,
    "floor_num": 4.0,
    "total_floors": 12.0,
    "parking_covered": 1.0,
    "overlooking_park": True,
    "overlooking_pool": False,
    "overlooking_main_road": False,
    "furnishing": "Semi-Furnished",
    "transaction": "Resale",
    "facing": "East",
    "ownership": "Freehold",
}


class TestEstateIQAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_ctx = TestClient(app)
        cls.client = cls.client_ctx.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_ctx.__exit__(None, None, None)

    def test_health_ready(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        d = r.json()
        self.assertEqual(d["api_status"], "ok")
        self.assertTrue(d["model_loaded"])
        self.assertTrue(d["model_ready"])
        self.assertTrue(d["conformal_ready"])
        self.assertTrue(d["explanation_ready"])
        self.assertTrue(d["full_prediction_service_ready"])
        self.assertEqual(d["model_version"], "1.0.0-conformal")

        live = self.client.get("/health/live")
        self.assertEqual(live.status_code, 200)
        self.assertEqual(live.json()["status"], "alive")

        ready = self.client.get("/health/ready")
        self.assertEqual(ready.status_code, 200)
        self.assertTrue(ready.json()["full_prediction_service_ready"])

    def test_single_model_load_lifecycle(self):
        from backend.app.services.model_loader import load_model_bundle as real_loader

        with patch("backend.app.main.load_model_bundle", wraps=real_loader) as spy:
            fresh_app = create_app()
            self.assertEqual(spy.call_count, 0, "create_app() must NOT load the model")
            with TestClient(fresh_app) as c:
                self.assertEqual(spy.call_count, 1, "lifespan startup must load the model exactly once")
                self.assertEqual(c.get("/health").status_code, 200)
                self.assertEqual(c.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": 90}).status_code, 200)
                self.assertEqual(c.post("/explain", json=SAMPLE_PUNE).status_code, 200)
                self.assertEqual(spy.call_count, 1, "routes must reuse initialized bundle without reloading")

    def test_shap_failure_does_not_break_health_or_predict(self):
        with patch("backend.app.services.model_loader.shap.TreeExplainer", side_effect=RuntimeError("SHAP init failed")):
            shap_down_app = create_app()
            with TestClient(shap_down_app) as c:
                h = c.get("/health")
                self.assertEqual(h.status_code, 200)
                d = h.json()
                self.assertTrue(d["model_ready"])
                self.assertTrue(d["conformal_ready"])
                self.assertTrue(d["full_prediction_service_ready"])
                self.assertFalse(d["explanation_ready"])

                p = c.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": 90})
                self.assertEqual(p.status_code, 200)
                self.assertGreater(p.json()["estimated_price_inr"], 0)

                e = c.post("/explain", json=SAMPLE_PUNE)
                self.assertEqual(e.status_code, 503)
                self.assertEqual(e.json()["error"], "explanation_unavailable")
                self.assertNotIn("traceback", e.text.lower())

    def test_missing_artifact_health_and_503(self):
        bad_cfg = Settings(
            conformal_model_path=ROOT / "models" / "does_not_exist.joblib",
            conformal_meta_path=ROOT / "models" / "does_not_exist.json",
        )
        with TestClient(create_app(bad_cfg)) as bad_client:
            live = bad_client.get("/health/live")
            self.assertEqual(live.status_code, 200)
            h = bad_client.get("/health")
            self.assertEqual(h.status_code, 503)
            self.assertEqual(h.json()["api_status"], "degraded")
            self.assertFalse(h.json()["artifact_available"])
            self.assertFalse(h.json()["model_ready"])
            ready = bad_client.get("/health/ready")
            self.assertEqual(ready.status_code, 503)
            p = bad_client.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": 90})
            self.assertEqual(p.status_code, 503)

    def test_metadata_endpoint(self):
        r = self.client.get("/metadata")
        self.assertEqual(r.status_code, 200)
        d = r.json()
        self.assertEqual(d["supported_cities"], ["Bangalore", "Pune", "Mumbai", "Nagpur"])
        self.assertEqual(d["supported_interval_levels"], [80, 90, 95])
        self.assertEqual(d["model_version"], "1.0.0-conformal")
        self.assertIn("2026 market prices", d["dataset_limitation_notice"])

    def test_predict_all_four_cities_and_warnings(self):
        for city in ["Bangalore", "Pune", "Mumbai", "Nagpur"]:
            prop = {**SAMPLE_PUNE, "city": city}
            r = self.client.post("/predict", json={"property": prop, "interval_level": 90})
            self.assertEqual(r.status_code, 200)
            d = r.json()
            self.assertEqual(d["city"], city)
            self.assertEqual(d["model_version"], "1.0.0-conformal")
            self.assertEqual(d["calibration_version"], "1.0.0-conformal")
            iv = d["prediction_interval"]
            self.assertGreaterEqual(iv["lower_inr"], 0.0)
            self.assertLessEqual(iv["lower_inr"], d["estimated_price_inr"])
            self.assertLessEqual(d["estimated_price_inr"], iv["upper_inr"])
            self.assertFalse(iv["is_city_conditional_guarantee"])
            if city == "Mumbai":
                self.assertIn("UNDERCOVERED", d["warnings"]["city_uncertainty_notice"])
                self.assertTrue(d["warnings"]["has_warnings"])
            if city == "Nagpur":
                self.assertIn("Low-sample", d["warnings"]["city_uncertainty_notice"])
                self.assertTrue(d["warnings"]["has_warnings"])

    def test_predict_interval_levels_and_invalid_level(self):
        for lvl in [80, 90, 95]:
            r = self.client.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": lvl})
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.json()["selected_interval_level"], lvl)
        bad = self.client.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": 99})
        self.assertEqual(bad.status_code, 422)

    def test_predict_optional_missing_and_validation_errors(self):
        minimal = {"city": "Bangalore", "area_type": "super", "area_sqft": 1200}
        r = self.client.post("/predict", json={"property": minimal})
        self.assertEqual(r.status_code, 200)

        # Invalid negative area
        r_area = self.client.post("/predict", json={"property": {**minimal, "area_sqft": -10}})
        self.assertEqual(r_area.status_code, 422)

        # Invalid floor > total_floors
        r_fl = self.client.post("/predict", json={"property": {**SAMPLE_PUNE, "floor_num": 15, "total_floors": 10}})
        self.assertEqual(r_fl.status_code, 422)

        # Unsupported city
        r_city = self.client.post("/predict", json={"property": {**minimal, "city": "Chennai"}})
        self.assertEqual(r_city.status_code, 422)

    def test_predict_extrapolation_and_unseen_category(self):
        extreme = {**SAMPLE_PUNE, "area_sqft": 60000.0, "furnishing": "Ultra-Futuristic"}
        r = self.client.post("/predict", json={"property": extreme})
        self.assertEqual(r.status_code, 200)
        w = r.json()["warnings"]
        self.assertTrue(w["has_warnings"])
        self.assertTrue(len(w["out_of_range_numeric"]) >= 1)
        self.assertTrue(len(w["unsupported_category"]) >= 1)

    def test_explain_matches_predict_and_additivity(self):
        p = self.client.post("/predict", json={"property": SAMPLE_PUNE, "interval_level": 90}).json()
        e = self.client.post("/explain", json=SAMPLE_PUNE)
        self.assertEqual(e.status_code, 200)
        d = e.json()
        self.assertEqual(d["model_version"], p["model_version"])
        self.assertAlmostEqual(d["predicted_log_price"], p["predicted_log_price"], places=3)
        self.assertLess(d["additivity_error"], 1e-4)
        self.assertEqual(len(d["contributions"]), 16)
        feat_names = {c["feature"] for c in d["contributions"]}
        self.assertNotIn("amount_inr", feat_names)
        self.assertNotIn("log1p_amount_inr", feat_names)

    def test_batch_predict_mixed_and_limits(self):
        # Empty batch -> 422
        r_empty = self.client.post("/predict/batch", json={"properties": []})
        self.assertEqual(r_empty.status_code, 422)

        # Mixed valid + invalid
        r_mix = self.client.post(
            "/predict/batch",
            json={
                "properties": [SAMPLE_PUNE, {**SAMPLE_PUNE, "area_sqft": -5}],
                "interval_level": 90,
            },
        )
        self.assertEqual(r_mix.status_code, 200)
        d = r_mix.json()
        self.assertEqual(d["total_records"], 2)
        self.assertEqual(d["valid_count"], 1)
        self.assertEqual(d["invalid_count"], 1)
        self.assertTrue(d["results"][0]["valid"])
        self.assertFalse(d["results"][1]["valid"])

        # Over limit -> 413
        too_many = [SAMPLE_PUNE] * 201
        r_big = self.client.post("/predict/batch", json={"properties": too_many})
        self.assertEqual(r_big.status_code, 413)

    def test_property_input_boundary_contracts(self):
        from pydantic import ValidationError
        from backend.app.schemas.property import PropertyInput

        # 1. Valid BHK values (including 0.5 Studio)
        for bhk_val in (0.5, 1.0, 1.5, 2.0, 20.0):
            p = PropertyInput(**{**SAMPLE_PUNE, "bhk": bhk_val})
            self.assertEqual(p.bhk, bhk_val)

        # 2. BHK below minimum (0 and negative)
        for bad_bhk in (0, -1):
            with self.assertRaises(ValidationError):
                PropertyInput(**{**SAMPLE_PUNE, "bhk": bad_bhk})

        # 3. BHK above maximum
        with self.assertRaises(ValidationError):
            PropertyInput(**{**SAMPLE_PUNE, "bhk": 20.5})

        # 4. Fractional BHK outside 0.5 step: backend currently enforces gt=0, le=20 only
        p_frac = PropertyInput(**{**SAMPLE_PUNE, "bhk": 1.2})
        self.assertEqual(p_frac.bhk, 1.2)

        # 5. Optional null numerical fields accepted and remain None
        null_prop = {
            "city": "Pune",
            "area_type": "carpet",
            "area_sqft": 900,
            "bhk": None,
            "bathroom_num": None,
            "balcony_num": None,
            "floor_num": None,
            "total_floors": None,
            "parking_covered": None,
        }
        p_null = PropertyInput(**null_prop)
        self.assertIsNone(p_null.bhk)
        self.assertIsNone(p_null.parking_covered)

        # 6. NaN and Infinity checks
        # Note: verify exact current Pydantic v2 behavior on area_sqft/bhk
        for bad_num in (float("nan"), float("inf"), float("-inf")):
            r = self.client.post(
                "/predict",
                content=(
                    '{"property":{"city":"Pune","area_type":"carpet","area_sqft":'
                    + ("NaN" if bad_num != bad_num else ("Infinity" if bad_num > 0 else "-Infinity"))
                    + "}}"
                ),
                headers={"Content-Type": "application/json"},
            )
            self.assertIn(r.status_code, (400, 422), f"Expected 4xx for {bad_num}, got {r.status_code}")

        # 7. Floor greater than total floors
        with self.assertRaises(ValidationError):
            PropertyInput(**{**SAMPLE_PUNE, "floor_num": 15, "total_floors": 10})

        # 8. Invalid categorical values (city, area_type)
        with self.assertRaises(ValidationError):
            PropertyInput(**{**SAMPLE_PUNE, "city": "Delhi"})
        with self.assertRaises(ValidationError):
            PropertyInput(**{**SAMPLE_PUNE, "area_type": "builtup"})

        # 9. Invalid boolean representations
        with self.assertRaises(ValidationError):
            PropertyInput(**{**SAMPLE_PUNE, "overlooking_park": "maybe"})

        # 10. Missing required fields
        for req_key in ("city", "area_type", "area_sqft"):
            missing = {k: v for k, v in SAMPLE_PUNE.items() if k != req_key}
            with self.assertRaises(ValidationError):
                PropertyInput(**missing)

    def test_performance_and_market_summary_endpoints(self):
        perf = self.client.get("/models/performance")
        self.assertEqual(perf.status_code, 200)
        pd_json = perf.json()
        self.assertIn("independent_test_overall", pd_json)
        self.assertEqual(len(pd_json["independent_test_by_city"]), 4)
        self.assertEqual(pd_json["independent_test_overall"]["n_obs"], 1266)

        mkt = self.client.get("/market/summary")
        self.assertEqual(mkt.status_code, 200)
        md_json = mkt.json()
        self.assertEqual(len(md_json["cities"]), 4)
        self.assertIn("NOT current 2026", md_json["label"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
