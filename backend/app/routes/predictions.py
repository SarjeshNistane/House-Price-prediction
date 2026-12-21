"""Single and batch prediction endpoints."""

from typing import List

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.prediction import BatchPredictionResponse, PredictionResponse
from backend.app.schemas.property import PredictionRequest
from backend.app.services.prediction_service import predict_batch, predict_single

router = APIRouter(tags=["Predictions"])


class BatchPredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    properties: List[dict] = Field(..., description="List of property input dictionaries.")
    interval_level: int = Field(default=90, description="Conformal nominal coverage: 80, 90, or 95.")


@router.post("/predict", response_model=PredictionResponse)
def predict_endpoint(payload: PredictionRequest, request: Request) -> PredictionResponse:
    return predict_single(
        prop=payload.property,
        interval_level=payload.interval_level,
        bundle=request.app.state.bundle,
        cfg=request.app.state.settings,
    )


@router.post("/predict/batch", response_model=BatchPredictionResponse)
def predict_batch_endpoint(payload: BatchPredictionRequest, request: Request) -> BatchPredictionResponse:
    cfg = request.app.state.settings
    if len(payload.properties) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Batch payload must contain at least one property record.",
        )
    if len(payload.properties) > cfg.max_batch_size:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Batch size {len(payload.properties)} exceeds maximum allowed limit of {cfg.max_batch_size}.",
        )
    return predict_batch(
        raw_items=payload.properties,
        interval_level=payload.interval_level,
        bundle=request.app.state.bundle,
        cfg=cfg,
    )
