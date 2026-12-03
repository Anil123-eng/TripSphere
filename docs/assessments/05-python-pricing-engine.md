# Assessment 05 - Python Pricing Engine

## Objective
Calculate seasonal rates, occupancy pricing, discounts, taxes, and cancellation fees using explicit currency precision and configurable rules.

## Implementation
- `apps/pricing/app/pricing.py` - Pricing engine (RatePlan, calculate, cancellation_fee, money)
- `apps/pricing/app/schemas.py` - Pydantic schemas
- `apps/pricing/app/main.py` - FastAPI app with `/price/calculate` endpoint

## Features
- Seasonal rate overrides
- Occupancy-based surcharges
- Stackable discounts
- `Decimal`-based currency precision (no float errors)
- Cancellation fee calculation with free window

## Tests
- `apps/pricing/tests/test_pricing.py` - 13 tests (standard stay, seasonal override, occupancy charge, discount stack, invalid dates, invalid plan, money precision, cancellation fee free/fee window, API calculate, invalid input, missing fields, benchmark)

## Usage
```bash
cd apps/pricing
PYTHONPATH=apps/pricing pytest tests/ -v
```
