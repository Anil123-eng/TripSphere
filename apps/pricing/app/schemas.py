from datetime import date
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, Field, field_validator, model_validator
from app.pricing import RatePlan, calculate as calc_calculate, cancellation_fee as calc_cancellation_fee, PricingError, money


class SeasonalOverride(BaseModel):
    start_date: date
    end_date: date
    price_override: Optional[str] = None
    adjustment_pct: Optional[str] = None

    @model_validator(mode="after")
    def check_price_fields(self):
        if self.price_override is not None and self.adjustment_pct is not None:
            raise ValueError("use either price_override or adjustment_pct, not both")
        return self


class RatePlanInput(BaseModel):
    base_price: str = Field(..., pattern=r"^\d+(\.\d{1,2})?$")
    currency: str = "USD"
    tax_rate: str = Field("0", pattern=r"^\d+(\.\d{1,2})?$")
    occupancy_extra_per_person: str = Field("0", pattern=r"^\d+(\.\d{1,2})?$")
    seasonal_overrides: list[SeasonalOverride] = []
    cancellation_policy: dict = {}

    @field_validator("currency")
    @classmethod
    def upper_currency(cls, v):
        return v.upper()


class PriceCalculateRequest(BaseModel):
    room_type_id: str
    check_in: date
    check_out: date
    guests: int = Field(1, ge=1)
    base_occupancy: int = Field(2, ge=1)
    rate_plan: RatePlanInput
    discount_codes: list[str] = []


class PriceCalculateResponse(BaseModel):
    currency: str
    nights: int
    base_price: str
    nightly_rates: list[dict]
    subtotal: str
    discounts: list[dict]
    discount_amount: str
    discounted_subtotal: str
    occupancy_charge: str
    tax_rate: str
    tax_amount: str
    total_amount: str


class CancellationFeeRequest(BaseModel):
    check_in: date
    cancel_date: Optional[date] = None
    total_amount: str = Field("0", pattern=r"^\d+(\.\d{1,2})?$")
    rate_plan: RatePlanInput


class CancellationFeeResponse(BaseModel):
    check_in: str
    cancel_date: str
    days_before_check_in: int
    free_until_days_before: int
    percent_fee: str
    fee_applies: bool
    fee_amount: str
    refund_amount: str
    currency: str


def to_rate_plan(inp: RatePlanInput) -> RatePlan:
    return RatePlan(
        base_price=inp.base_price,
        currency=inp.currency,
        tax_rate=inp.tax_rate,
        occupancy_extra_per_person=inp.occupancy_extra_per_person,
        seasonal_overrides=[
            {
                "start_date": o.start_date,
                "end_date": o.end_date,
                "price_override": o.price_override,
                "adjustment_pct": o.adjustment_pct,
            }
            for o in inp.seasonal_overrides
        ],
        cancellation_policy=inp.cancellation_policy,
    )
