"""EstateIQ FastAPI Application Entrypoint.

Lifecycle guarantee:
  - create_app() does NOT load the model bundle; it sets a safe uninitialized default.
  - lifespan() loads the conformal model bundle + SHAP explainer EXACTLY ONCE on startup
    and releases the reference on shutdown.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.core.config import Settings, settings as default_settings
from backend.app.core.exceptions import register_exception_handlers
from backend.app.routes import analytics, explanations, health, metadata, performance, predictions
from backend.app.services.model_loader import ModelBundle, load_model_bundle

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)


def create_app(cfg: Optional[Settings] = None) -> FastAPI:
    app_cfg = cfg or default_settings

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = app_cfg
        app.state.bundle = load_model_bundle(app_cfg)
        try:
            yield
        finally:
            app.state.bundle = ModelBundle()

    app = FastAPI(
        title=app_cfg.app_name,
        version=app_cfg.app_version,
        description=(
            "EstateIQ pooled multi-city residential asking-price estimation API "
            "with group-aware split conformal prediction intervals, SHAP explainability, "
            "and extrapolation warnings. Not a verified transaction valuation service."
        ),
        lifespan=lifespan,
    )

    # Safe uninitialized state during app construction (zero model loading here)
    app.state.settings = app_cfg
    app.state.bundle = ModelBundle()

    # Explicit env-driven CORS origins; no wildcard credentials
    allow_creds = "*" not in app_cfg.allowed_origins
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_cfg.allowed_origins,
        allow_credentials=allow_creds,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    register_exception_handlers(app)

    app.include_router(health.router)
    app.include_router(metadata.router)
    app.include_router(predictions.router)
    app.include_router(explanations.router)
    app.include_router(performance.router)
    app.include_router(analytics.router)

    return app


app = create_app()
