"""EstateIQ - Task 02 Validation Tests for Cleaning & Feature Engineering Pipeline."""

import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

import clean_data as cd  # noqa: E402


class TestCleaningHelpers(unittest.TestCase):
    def test_price_parsing(self):
        self.assertEqual(cd.parse_amount_inr("42 Lac "), (4_200_000.0, "valid"))
        self.assertEqual(cd.parse_amount_inr("1.40 Cr"), (14_000_000.0, "valid"))
        amt, status = cd.parse_amount_inr("Call for Price")
        self.assertTrue(np.isnan(amt))
        self.assertEqual(status, "call_for_price")
        amt0, status0 = cd.parse_amount_inr("0 Lac")
        self.assertTrue(np.isnan(amt0))
        self.assertEqual(status0, "non_positive")
        amt_bad, status_bad = cd.parse_amount_inr("TBD")
        self.assertTrue(np.isnan(amt_bad))
        self.assertEqual(status_bad, "unparseable")

    def test_area_conversion(self):
        v, u, sqft = cd.parse_area_value_unit("1,200 sqft")
        self.assertEqual((v, u, sqft), (1200.0, "sqft", 1200.0))
        v, u, sqft = cd.parse_area_value_unit("100 sqm")
        self.assertAlmostEqual(sqft, 1076.39, places=2)
        self.assertEqual(u, "sqm")
        v, u, sqft = cd.parse_area_value_unit("2 marla")
        self.assertAlmostEqual(sqft, 544.5, places=2)
        v, u, sqft = cd.parse_area_value_unit(np.nan)
        self.assertTrue(np.isnan(sqft))
        self.assertIsNone(u)

    def test_floor_extraction(self):
        self.assertEqual(cd.parse_floor("10 out of 20"), (10.0, 20.0, 0.5))
        self.assertEqual(cd.parse_floor("Ground out of 4"), (0.0, 4.0, 0.0))
        fl, tot, ratio = cd.parse_floor("Upper Basement out of 5")
        self.assertEqual((fl, tot), (-1.0, 5.0))
        self.assertTrue(np.isnan(ratio))
        fl, tot, ratio = cd.parse_floor("4")
        self.assertEqual(fl, 4.0)
        self.assertTrue(np.isnan(tot))
        self.assertTrue(np.isnan(ratio))

    def test_parking_extraction(self):
        cov, opn, flag = cd.parse_parking("1 Covered")
        self.assertEqual((cov, flag), (1.0, 0))
        self.assertTrue(np.isnan(opn))
        cov, opn, flag = cd.parse_parking("2 Covered,")
        self.assertEqual((cov, flag), (2.0, 0))
        self.assertTrue(np.isnan(opn))
        cov, opn, flag = cd.parse_parking("1 Covered 2 Open")
        self.assertEqual((cov, opn, flag), (1.0, 2.0, 0))
        cov, opn, flag = cd.parse_parking("302 Covered")
        self.assertTrue(np.isnan(cov))
        self.assertEqual(flag, 1)
        cov, opn, flag = cd.parse_parking("509 Covered,")
        self.assertTrue(np.isnan(cov))
        self.assertEqual(flag, 1)

    def test_city_normalization(self):
        self.assertEqual(cd.normalize_city("bangalore"), "Bangalore")
        self.assertEqual(cd.normalize_city("Pune"), "Pune")
        self.assertEqual(cd.normalize_city("mumbai"), "Mumbai")
        self.assertEqual(cd.normalize_city("nagpur"), "Nagpur")
        self.assertIsNone(cd.normalize_city("thane"))
        self.assertIsNone(cd.normalize_city("navi-mumbai"))
        self.assertIsNone(cd.normalize_city("new-delhi"))

    def test_title_parsing(self):
        bhk, pt, loc = cd.parse_title("3 BHK Ready to Occupy Flat for sale Amravati Road", "Nagpur")
        self.assertEqual(bhk, 3.0)
        self.assertEqual(pt, "Flat")
        self.assertEqual(loc, "Amravati Road")

        bhk, pt, loc = cd.parse_title("> 10 BHK Ready to Occupy Flat for sale in LIVA ROCA Juhu", "Mumbai")
        self.assertEqual(bhk, 11.0)
        self.assertEqual(pt, "Flat")
        self.assertIsNone(loc)

        bhk, pt, loc = cd.parse_title("Studio Apartment for sale Katraj", "Pune")
        self.assertEqual(bhk, 0.5)
        self.assertEqual(pt, "Studio")
        self.assertEqual(loc, "Katraj")


class TestProcessedOutputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cleaned = pd.read_csv(ROOT / "data" / "processed" / "estateiq_cleaned.csv")
        cls.train = pd.read_csv(ROOT / "data" / "processed" / "estateiq_training_ready.csv")

    def test_no_exact_duplicates_in_outputs(self):
        # Cleaned data is strictly deduplicated across all raw columns excl. Index
        raw = pd.read_csv(ROOT / "data" / "raw" / "house_prices.csv", low_memory=False)
        cols_no_idx = [c for c in raw.columns if c.lower() != "index"]
        raw_t4 = raw[raw["location"].str.lower().isin(["bangalore", "pune", "mumbai", "nagpur"])]
        expected_unique = len(raw_t4.drop_duplicates(subset=cols_no_idx))
        self.assertEqual(len(self.cleaned), expected_unique)
        # Projected duplicates on reduced model columns are preserved (not blindly deleted)
        proj_dups = self.train.duplicated().sum()
        self.assertLessEqual(proj_dups, 100)

    def test_city_scope_strict(self):
        expected = {"Bangalore", "Pune", "Mumbai", "Nagpur"}
        self.assertEqual(set(self.cleaned["city"].unique()), expected)
        self.assertEqual(set(self.train["city"].unique()), expected)

    def test_no_leakage_or_dead_columns(self):
        forbidden = {"Index", "Price (in rupees)", "Description", "Dimensions", "Plot Area", "Status"}
        self.assertTrue(forbidden.isdisjoint(self.cleaned.columns))
        self.assertTrue(forbidden.isdisjoint(self.train.columns))
        self.assertNotIn("locality_candidate", self.train.columns)

    def test_training_ready_validity_and_consistency(self):
        self.assertEqual(len(self.train), 6318)
        self.assertTrue((self.train["amount_inr"] > 0).all())
        self.assertTrue(self.train["amount_inr"].notna().all())
        self.assertTrue(np.allclose(self.train["log1p_amount_inr"], np.log1p(self.train["amount_inr"]), atol=1e-6))
        self.assertTrue(self.train["area_sqft"].between(100, 50000).all())
        self.assertTrue(set(self.train["area_type"].unique()).issubset({"carpet", "super"}))
        self.assertFalse((self.train["transaction"].str.lower() == "rent/lease").any())
        valid_ratio = self.train["floor_ratio"].dropna()
        self.assertTrue(valid_ratio.between(0.0, 1.0).all())

    def test_city_counts_reconciled(self):
        counts = self.train["city"].value_counts().to_dict()
        self.assertEqual(counts, {"Bangalore": 2924, "Pune": 2174, "Mumbai": 908, "Nagpur": 312})


if __name__ == "__main__":
    unittest.main(verbosity=2)
