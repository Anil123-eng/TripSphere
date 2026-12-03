"""TripSphere pricing engine tests."""

import time
from datetime import date, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.pricing import RatePlan, calculate, cancellation_fee, PricingError, money

client = TestClient(app)


BASE_PLAN = RatePlan(
    base_price="250.00",
    currency="USD",
    tax_rate="10",
    occupancy_extra_per_person="20.00",
    seasonal_overrides=[
        {
            "start_date": date(2027, 1, 15),
            "end_date": date(2027, 1, 20),
            "price_override": "320.00",
        }
    ],
    cancellation_policy={"free_until_days_before": 7, "percent_fee": 50},
)


def test_calculate_standard_stay():
    result = calculate(
        check_in=date(2027, 1, 10),
        check_out=date(2027, 1, 13),
        plan=BASE_PLAN,
        guests=2,
    )
    assert result["currency"] == "USD"
    assert result["nights"] == 3
    # 3 nights * 250 = 750 subtotal
    assert Decimal(result["subtotal"]) == Decimal("750.00")
    assert Decimal(result["tax_amount"]) == Decimal("75.00")
    assert Decimal(result["total_amount"]) == Decimal("825.00")


def test_calculate_seasonal_override():
    result = calculate(
        check_in=date(2027, 1, 16),
        check_out=date(2027, 1, 18),
        plan=BASE_PLAN,
        guests=2,
    )
    # 2 nights at seasonal override 320
    assert Decimal(result["subtotal"]) == Decimal("640.00")


def test_calculate_occupancy_charge():
    result = calculate(
        check_in=date(2027, 1, 10),
        check_out=date(2027, 1, 11),
        plan=BASE_PLAN,
        guests=4,
        base_occupancy=2,
    )
    # 2 extra guests * 20 * 1 night = 40
    assert Decimal(result["occupancy_charge"]) == Decimal("40.00")


def test_calculate_discounts_stack():
    # Early bird: book 40 days ahead for a stay starting 40 days from now
    future = date.today() + timedelta(days=40)
    result = calculate(
        check_in=future,
        check_out=future + timedelta(days=5),
        plan=RatePlan(base_price="100.00", tax_rate="0"),
        guests=2,
        discount_codes=["EARLYBIRD", "STAY5"],
    )
    # 5 nights * 100 = 500; discounts 10% + 5% = 15% => 75 off
    assert Decimal(result["discount_amount"]) == Decimal("75.00")
    assert Decimal(result["discounted_subtotal"]) == Decimal("425.00")


def test_calculate_invalid_dates():
    with pytest.raises(PricingError):
        calculate(check_in=date(2027, 1, 10), check_out=date(2027, 1, 10), plan=BASE_PLAN)
    with pytest.raises(PricingError):
        calculate(check_in=date(2027, 1, 13), check_out=date(2027, 1, 10), plan=BASE_PLAN)


def test_calculate_invalid_plan():
    with pytest.raises(PricingError):
        RatePlan(base_price="-10.00")
    with pytest.raises(PricingError):
        RatePlan(base_price="100.00", tax_rate="110")


def test_cancellation_fee_free_window():
    result = cancellation_fee(
        check_in=date(2027, 1, 20),
        plan=BASE_PLAN,
        cancel_date=date(2027, 1, 10),  # 10 days before > 7 free window
        total_amount="1000.00",
    )
    assert result["fee_applies"] is False
    assert Decimal(result["fee_amount"]) == Decimal("0.00")
    assert Decimal(result["refund_amount"]) == Decimal("1000.00")


def test_cancellation_fee_fee_window():
    result = cancellation_fee(
        check_in=date(2027, 1, 20),
        plan=BASE_PLAN,
        cancel_date=date(2027, 1, 16),  # 4 days before < 7
        total_amount="1000.00",
    )
    assert result["fee_applies"] is True
    assert Decimal(result["fee_amount"]) == Decimal("500.00")
    assert Decimal(result["refund_amount"]) == Decimal("500.00")


def test_money_precision():
    # Decimal precision: 0.005 rounds up
    assert money("0.005") == Decimal("0.01")
    assert money("0.004") == Decimal("0.00")


def test_api_calculate():
    payload = {
        "room_type_id": "rt-1",
        "check_in": "2027-01-10",
        "check_out": "2027-01-13",
        "guests": 2,
        "rate_plan": {
            "base_price": "250.00",
            "tax_rate": "10",
            "occupancy_extra_per_person": "20.00",
            "seasonal_overrides": [
                {"start_date": "2027-01-15", "end_date": "2027-01-20", "price_override": "320.00"}
            ],
            "cancellation_policy": {"free_until_days_before": 7, "percent_fee": 50},
        },
    }
    response = client.post("/price/calculate", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()
    assert Decimal(data["total_amount"]) == Decimal("825.00")


def test_api_invalid_input():
    response = client.post(
        "/price/calculate",
        json={"room_type_id": "rt-1", "check_in": "2027-01-13", "check_out": "2027-01-10", "rate_plan": {"base_price": "100"}},
    )
    assert response.status_code == 400


def test_api_missing_fields():
    response = client.post("/price/calculate", json={})
    assert response.status_code == 422


def test_pricing_benchmark():
    """Small correctness/performance benchmark: 1000 calculations should complete quickly."""
    plan = RatePlan(base_price="150.00", tax_rate="8")
    start = time.perf_counter()
    for i in range(1000):
        ci = date(2027, 1, 1)
        calculate(check_in=ci, check_out=ci + timedelta(days=i % 10 + 1), plan=plan, guests=(i % 4) + 1)
    elapsed = time.perf_counter() - start
    assert elapsed < 5.0, f"pricing too slow: {elapsed:.3f}s for 1000 calculations"
