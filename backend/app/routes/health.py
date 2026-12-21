"""Liveness and true readiness health endpoints."""

from fastapi import APIRouter, Request, Response, status

from backend.app.schemas.metadata import HealthResponse

router = APIRouter(tags=["Health"])


def _build_health(bundle) -> HealthResponse:
    return HealthResponse(
        api_status="ok" if bundle.full_prediction_service_ready else "degraded",
        model_loaded=bundle.model_loaded,
        model_ready=bundle.model_ready,
        conformal_ready=bundle.conformal_ready,
        explanation_ready=bundle.explanation_ready,
        full_prediction_service_ready=bundle.full_prediction_service_ready,
        model_version=bundle.model_version,
        artifact_available=bundle.artifact_available,
    )


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request, response: Response) -> HealthResponse:
    bundle = request.app.state.bundle
    payload = _build_health(bundle)
    if not bundle.full_prediction_service_ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return payload


@router.get("/health/live")
def liveness_check() -> dict:
    """Process liveness only (does not check model readiness)."""
    return {"status": "alive"}


@router.get("/health/ready", response_model=HealthResponse)
def readiness_check(request: Request, response: Response) -> HealthResponse:
    """True readiness check for load balancers / Render."""
    bundle = request.app.state.bundle
    payload = _build_health(bundle)
    if not bundle.full_prediction_service_ready:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return payload
