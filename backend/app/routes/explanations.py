"""Local SHAP explanation endpoint (strictly coupled to conformal serving model)."""

from fastapi import APIRouter, Request

from backend.app.schemas.explanation import ExplanationResponse
from backend.app.schemas.property import PropertyInput
from backend.app.services.explanation_service import explain_single

router = APIRouter(tags=["Explanations"])


@router.post("/explain", response_model=ExplanationResponse)
def explain_endpoint(prop: PropertyInput, request: Request) -> ExplanationResponse:
    return explain_single(prop=prop, bundle=request.app.state.bundle)
