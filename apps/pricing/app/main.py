from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from app.schemas import (
    PriceCalculateRequest,
    PriceCalculateResponse,
    CancellationFeeRequest,
    CancellationFeeResponse,
    to_rate_plan,
)
from app.pricing import calculate as calc_calculate, cancellation_fee as calc_cancellation_fee, PricingError
from decimal import Decimal

app = FastAPI(title="TripSphere Pricing Engine", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "ok", "service": "pricing"}


@app.get("/ready")
def ready():
    return {"status": "ready", "service": "pricing"}


@app.post("/price/calculate", response_model=PriceCalculateResponse)
def price_calculate(req: PriceCalculateRequest):
    try:
        plan = to_rate_plan(req.rate_plan)
        result = calc_calculate(
            check_in=req.check_in,
            check_out=req.check_out,
            plan=plan,
            guests=req.guests,
            base_occupancy=req.base_occupancy,
            discount_codes=req.discount_codes,
        )
        return PriceCalculateResponse(**result)
    except PricingError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:  # pragma: no cover - safety net
        raise HTTPException(status_code=500, detail="pricing calculation failed")


@app.post("/price/cancellation-fee", response_model=CancellationFeeResponse)
def price_cancellation_fee(req: CancellationFeeRequest):
    try:
        plan = to_rate_plan(req.rate_plan)
        result = calc_cancellation_fee(
            check_in=req.check_in,
            plan=plan,
            cancel_date=req.cancel_date,
            total_amount=req.total_amount,
        )
        return CancellationFeeResponse(**result)
    except PricingError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:  # pragma: no cover - safety net
        raise HTTPException(status_code=500, detail="cancellation fee calculation failed")
