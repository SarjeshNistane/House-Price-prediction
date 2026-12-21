"""Structured exception handling without leaking internal stack traces or paths."""

from __future__ import annotations

import logging
import math

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("estateiq")


class ModelNotReadyError(RuntimeError):
    """Raised when the serving model bundle is unavailable or failed to load."""


class UnsupportedIntervalError(ValueError):
    """Raised when an unsupported conformal nominal coverage level is requested."""


class ExplanationUnavailableError(RuntimeError):
    """Raised when the SHAP explainer failed to initialize on startup."""


class ExplanationError(RuntimeError):
    """Raised when SHAP explanation computation fails unexpectedly at runtime."""


def _sanitize_non_finite(value):
    if isinstance(value, float) and not math.isfinite(value):
        return str(value)
    if isinstance(value, dict):
        return {k: _sanitize_non_finite(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_sanitize_non_finite(v) for v in value]
    if isinstance(value, tuple):
        return [_sanitize_non_finite(v) for v in value]
    return value


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def request_validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        safe_errors = _sanitize_non_finite(jsonable_encoder(exc.errors(), custom_encoder={float: lambda v: str(v) if not math.isfinite(v) else v}))
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"detail": safe_errors},
        )

    @app.exception_handler(ModelNotReadyError)
    async def model_not_ready_handler(_: Request, exc: ModelNotReadyError) -> JSONResponse:
        logger.error("Model not ready: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "error": "model_not_ready",
                "message": "The prediction model is currently unavailable.",
            },
        )

    @app.exception_handler(UnsupportedIntervalError)
    async def unsupported_interval_handler(_: Request, exc: UnsupportedIntervalError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": "unsupported_interval_level",
                "message": str(exc),
            },
        )

    @app.exception_handler(ExplanationUnavailableError)
    async def explanation_unavailable_handler(_: Request, exc: ExplanationUnavailableError) -> JSONResponse:
        logger.warning("Explanation unavailable: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "error": "explanation_unavailable",
                "message": "SHAP explanation service is currently unavailable.",
            },
        )

    @app.exception_handler(ExplanationError)
    async def explanation_error_handler(_: Request, exc: ExplanationError) -> JSONResponse:
        logger.error("Explanation error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "explanation_failed",
                "message": "Unable to generate SHAP explanation for this request.",
            },
        )

    @app.exception_handler(Exception)
    async def generic_error_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "internal_server_error",
                "message": "An unexpected internal error occurred.",
            },
        )
