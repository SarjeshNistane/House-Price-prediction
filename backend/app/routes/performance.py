"""Model evaluation & validation performance report endpoint."""

from fastapi import APIRouter, Request

from backend.app.services.analytics_service import get_performance_report

router = APIRouter(tags=["Performance"])


@router.get("/models/performance")
def model_performance(request: Request) -> dict:
    return get_performance_report(request.app.state.settings.reports_dir)
