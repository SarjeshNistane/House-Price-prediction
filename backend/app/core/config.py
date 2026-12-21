"""Centralized environment-driven configuration for EstateIQ API."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List

REPO_ROOT = Path(__file__).resolve().parent.parent.parent.parent

DATASET_LIMITATION_NOTICE = (
    "This model estimates historical property asking prices from a dataset without "
    "verified listing dates. Its results do not represent verified transaction prices "
    "or validated current 2026 market prices."
)

SHAP_INTERPRETATION_NOTICE = (
    "SHAP contributions are additive values in log1p(asking_price_inr) space and "
    "describe learned model associations — not causal effects or additive INR amounts."
)


def _parse_origins(raw: str) -> List[str]:
    return [o.strip() for o in raw.split(",") if o.strip()]


@dataclass(frozen=True)
class Settings:
    app_name: str = "EstateIQ API"
    app_version: str = "1.0.0"
    conformal_model_path: Path = field(
        default_factory=lambda: Path(
            os.getenv(
                "ESTATEIQ_CONFORMAL_MODEL_PATH",
                str(REPO_ROOT / "models" / "estateiq_v1_conformal_model.joblib"),
            )
        )
    )
    conformal_meta_path: Path = field(
        default_factory=lambda: Path(
            os.getenv(
                "ESTATEIQ_CONFORMAL_META_PATH",
                str(REPO_ROOT / "models" / "estateiq_v1_conformal_metadata.json"),
            )
        )
    )
    reports_dir: Path = field(
        default_factory=lambda: Path(
            os.getenv("ESTATEIQ_REPORTS_DIR", str(REPO_ROOT / "reports"))
        )
    )
    allowed_origins: List[str] = field(
        default_factory=lambda: _parse_origins(
            os.getenv(
                "ESTATEIQ_ALLOWED_ORIGINS",
                "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
            )
        )
    )
    max_batch_size: int = field(
        default_factory=lambda: int(os.getenv("ESTATEIQ_MAX_BATCH_SIZE", "200"))
    )
    supported_interval_levels: tuple[int, ...] = (80, 90, 95)
    default_interval_level: int = 90
    supported_cities: tuple[str, ...] = ("Bangalore", "Pune", "Mumbai", "Nagpur")


settings = Settings()
