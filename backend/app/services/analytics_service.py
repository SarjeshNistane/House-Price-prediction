"""Read-only analytics service serving verified aggregate reports."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import pandas as pd

from backend.app.core.config import DATASET_LIMITATION_NOTICE


def _file_mtime(path: Path) -> float:
    return path.stat().st_mtime if path.exists() else -1.0


@lru_cache(maxsize=16)
def _read_csv_records_cached(path_str: str, mtime: float) -> list:
    if mtime < 0:
        return []
    df = pd.read_csv(path_str)
    return df.where(pd.notna(df), None).to_dict(orient="records")


@lru_cache(maxsize=8)
def _read_json_cached(path_str: str, mtime: float) -> dict:
    if mtime < 0:
        return {}
    with open(path_str, encoding="utf-8") as f:
        return json.load(f)


def _read_csv_records(path: Path) -> list:
    return _read_csv_records_cached(str(path), _file_mtime(path))


def get_performance_report(reports_dir: Path) -> dict:
    val_dir = reports_dir / "validation"
    unc_dir = reports_dir / "uncertainty"
    test_metrics_path = val_dir / "test_metrics.json"
    test_metrics = _read_json_cached(str(test_metrics_path), _file_mtime(test_metrics_path))

    return {
        "note": (
            "Development CV results, independent test results (locked Task 05 model v1.0.0), "
            "and split-conformal coverage results (Task 06 model v1.0.0-conformal) are distinct "
            "and must not be conflated. No metrics are recomputed on the test set during API calls."
        ),
        "development_cv_comparison": _read_csv_records(val_dir / "cv_comparison.csv"),
        "independent_test_overall": test_metrics,
        "independent_test_by_city": _read_csv_records(val_dir / "city_wise_test_metrics.csv"),
        "conformal_interval_overall": _read_csv_records(unc_dir / "prediction_interval_metrics.csv"),
        "conformal_interval_by_city": _read_csv_records(unc_dir / "city_wise_interval_coverage.csv"),
        "dataset_limitation_notice": DATASET_LIMITATION_NOTICE,
    }


def get_market_summary(reports_dir: Path) -> dict:
    eda_dir = reports_dir / "eda"
    return {
        "label": "Historical Scraped Listing Dataset Summary (NOT current 2026 market prices or official valuations)",
        "cities": _read_csv_records(eda_dir / "city_analysis.csv"),
        "coverage_warnings": [
            "No listing observation timestamps or verified transaction dates exist in the source dataset.",
            "Nagpur has only 312 eligible unique listings (63 in independent test set); medians reflect small historical samples.",
            "Mumbai shows very wide intra-city dispersion due to unobserved micro-locality premiums.",
            "No locality, PIN code, or geographic coordinate analytics are available in EstateIQ v1.",
        ],
        "dataset_limitation_notice": DATASET_LIMITATION_NOTICE,
    }
