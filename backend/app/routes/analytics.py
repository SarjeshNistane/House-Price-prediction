"""Historical market listing summary endpoint."""

from fastapi import APIRouter, Request

from backend.app.services.analytics_service import get_market_summary

router = APIRouter(tags=["Analytics"])


@router.get("/market/summary")
def market_summary(request: Request) -> dict:
    return get_market_summary(request.app.state.settings.reports_dir)
