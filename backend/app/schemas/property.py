"""Strict Pydantic v2 request schema matching the exact 16-feature EstateIQ v1 schema."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SupportedCity = Literal["Bangalore", "Pune", "Mumbai", "Nagpur"]
AreaType = Literal["carpet", "super"]


class PropertyInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    # Required categorical fields
    city: SupportedCity = Field(..., description="Supported v1 city.")
    area_type: AreaType = Field(..., description="Measurement type: 'carpet' or 'super'.")
    furnishing: str = Field(default="Unknown", min_length=1, max_length=60)
    transaction: str = Field(default="Unknown", min_length=1, max_length=60)
    facing: str = Field(default="Unknown", min_length=1, max_length=60)
    ownership: str = Field(default="Unknown", min_length=1, max_length=60)

    # Required primary numeric field
    area_sqft: float = Field(..., gt=0, le=100000, description="Floor area in square feet (> 0).")

    # Optional numeric fields (imputed inside the trained pipeline when omitted)
    bhk: Optional[float] = Field(default=None, gt=0, le=20, description="Bedroom count (0.5 for Studio).")
    bathroom_num: Optional[float] = Field(default=None, ge=0, le=20)
    balcony_num: Optional[float] = Field(default=None, ge=0, le=20)
    floor_num: Optional[float] = Field(default=None, ge=-5, le=150)
    total_floors: Optional[float] = Field(default=None, ge=1, le=150)
    parking_covered: Optional[float] = Field(default=None, ge=0, le=10)

    # Binary indicators
    overlooking_park: bool = Field(default=False)
    overlooking_pool: bool = Field(default=False)
    overlooking_main_road: bool = Field(default=False)

    @field_validator("city", mode="before")
    @classmethod
    def normalize_city_case(cls, v: object) -> object:
        if isinstance(v, str):
            return v.strip().title()
        return v

    @field_validator("area_type", mode="before")
    @classmethod
    def normalize_area_type(cls, v: object) -> object:
        if isinstance(v, str):
            return v.strip().lower()
        return v

    @model_validator(mode="after")
    def validate_floor_relationship(self) -> "PropertyInput":
        if (
            self.floor_num is not None
            and self.total_floors is not None
            and self.floor_num > self.total_floors
        ):
            raise ValueError("floor_num cannot exceed total_floors.")
        return self

    def to_model_row(self) -> dict:
        """Convert validated input into exact 16-feature dictionary expected by pipeline."""
        return {
            "area_sqft": float(self.area_sqft),
            "bhk": None if self.bhk is None else float(self.bhk),
            "bathroom_num": None if self.bathroom_num is None else float(self.bathroom_num),
            "balcony_num": None if self.balcony_num is None else float(self.balcony_num),
            "floor_num": None if self.floor_num is None else float(self.floor_num),
            "total_floors": None if self.total_floors is None else float(self.total_floors),
            "parking_covered": None if self.parking_covered is None else float(self.parking_covered),
            "overlooking_park": int(self.overlooking_park),
            "overlooking_pool": int(self.overlooking_pool),
            "overlooking_main_road": int(self.overlooking_main_road),
            "city": self.city,
            "area_type": self.area_type,
            "furnishing": self.furnishing,
            "transaction": self.transaction,
            "facing": self.facing,
            "ownership": self.ownership,
        }


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    property: PropertyInput
    interval_level: int = Field(default=90, description="Conformal nominal coverage: 80, 90, or 95.")
