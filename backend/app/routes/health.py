"""Health and readiness endpoint."""

from fastapi import APIRouter, Request

from backend.app.schemas.metadata import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    bundle = request.app.state.bundle
    return HealthResponse(
        api_status="ok",
        model_loaded=bundle.model_loaded,
        model_ready=bundle.model_ready,
        conformal_ready=bundle.conformal_ready,
        explanation_ready=bundle.explanation_ready,
        full_prediction_service_ready=bundle.full_prediction_service_ready,
        model_version=bundle.model_version,
        artifact_available=bundle.artifact_available,
    )
