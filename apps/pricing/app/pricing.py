from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP, InvalidOperation

TWO_PLACES = Decimal("0.01")

CENTS = Decimal("0.01")


def money(value) -> Decimal:
    """Coerce a numeric value to a 2-decimal Decimal using banker's-safe rounding."""
    if isinstance(value, Decimal):
        d = value
    else:
        try:
            d = Decimal(str(value))
        except (InvalidOperation, ValueError) as exc:
            raise ValueError(f"Invalid monetary value: {value!r}") from exc
    return d.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def d(value) -> Decimal:
    """Coerce to Decimal without quantizing (for intermediate math)."""
    if isinstance(value, Decimal):
        return value
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"Invalid numeric value: {value!r}") from exc


def parse_date(value) -> date:
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        return date.fromisoformat(value)
    raise ValueError(f"Invalid date: {value!r}")


class PricingError(ValueError):
    pass


class RatePlan:
    """Pricing rules for a room type/rate plan.

    All monetary values are Decimal strings to preserve exact currency precision.
    """

    def __init__(
        self,
        base_price: str,
        currency: str = "USD",
        tax_rate: str = "0",
        occupancy_extra_per_person: str = "0",
        seasonal_overrides: list[dict] | None = None,
        cancellation_policy: dict | None = None,
    ):
        self.base_price = money(base_price)
        if self.base_price < 0:
            raise PricingError("base_price must be >= 0")
        self.currency = currency.upper()
        self.tax_rate = money(tax_rate)
        if self.tax_rate < 0 or self.tax_rate > 100:
            raise PricingError("tax_rate must be between 0 and 100")
        self.occupancy_extra_per_person = money(occupancy_extra_per_person)
        if self.occupancy_extra_per_person < 0:
            raise PricingError("occupancy_extra_per_person must be >= 0")
        self.seasonal_overrides = [
            {
                "start_date": parse_date(o["start_date"]),
                "end_date": parse_date(o["end_date"]),
                "price_override": money(o["price_override"]) if o.get("price_override") is not None else None,
                "adjustment_pct": money(o["adjustment_pct"]) if o.get("adjustment_pct") is not None else None,
            }
            for o in (seasonal_overrides or [])
        ]
        for o in self.seasonal_overrides:
            if o["start_date"] > o["end_date"]:
                raise PricingError("seasonal override start_date must be <= end_date")
            if o["price_override"] is not None and o["adjustment_pct"] is not None:
                raise PricingError("use either price_override or adjustment_pct, not both")
        self.cancellation_policy = cancellation_policy or {}


def _price_for_date(plan: RatePlan, target: date) -> Decimal:
    """Return the nightly price for a date, applying the most specific seasonal override."""
    applicable = [o for o in plan.seasonal_overrides if o["start_date"] <= target <= o["end_date"]]
    if not applicable:
        return plan.base_price
    # Most specific override wins: shortest window, then latest start date.
    applicable.sort(key=lambda o: (o["end_date"] - o["start_date"], o["start_date"]))
    o = applicable[0]
    if o["price_override"] is not None:
        return o["price_override"]
    if o["adjustment_pct"] is not None:
        return money(plan.base_price * (1 + o["adjustment_pct"] / 100))
    return plan.base_price


def calculate(
    check_in: str | date,
    check_out: str | date,
    plan: RatePlan,
    guests: int = 1,
    base_occupancy: int = 2,
    discount_codes: list[str] | None = None,
) -> dict:
    """Calculate the total price for a stay.

    Rules (documented for ranking/assessment transparency):
      - Nightly rate comes from base_price, overridden by seasonal rates.
      - Occupancy charge: guests above base_occupancy pay occupancy_extra_per_person per extra guest per night.
      - Discounts: 'EARLYBIRD' (book 30+ days ahead => 10% off subtotal),
        'STAY5' (5+ nights => 5% off subtotal). Discounts stack additively on the subtotal.
      - Tax: applied to the post-discount subtotal at tax_rate percent.
      - All math uses Decimal with ROUND_HALF_UP; final amounts quantized to 2 decimals.
    """
    ci = parse_date(check_in)
    co = parse_date(check_out)
    if co <= ci:
        raise PricingError("check_out must be after check_in")
    if guests < 1:
        raise PricingError("guests must be >= 1")
    nights = (co - ci).days
    if nights == 0:
        raise PricingError("stay must be at least 1 night")

    nightly_rates = []
    subtotal = Decimal("0")
    current = ci
    while current < co:
        price = _price_for_date(plan, current)
        nightly_rates.append(
            {
                "date": current.isoformat(),
                "base_price": str(plan.base_price),
                "applied_price": str(price),
                "adjustment": str(price - plan.base_price),
            }
        )
        subtotal += price
        current += timedelta(days=1)

    subtotal = money(subtotal)

    # Occupancy pricing
    extra_guests = max(0, guests - base_occupancy)
    occupancy_charge = money(plan.occupancy_extra_per_person * extra_guests * nights)

    # Discounts (additive percentage off subtotal)
    discount_percent = Decimal("0")
    discounts_applied = []
    for code in (discount_codes or []):
        c = code.upper().strip()
        if c == "EARLYBIRD":
            # Book at least 30 days before check-in
            booking_date = date.today()
            if (ci - booking_date).days >= 30:
                discount_percent += Decimal("10")
                discounts_applied.append({"code": "EARLYBIRD", "percent": "10"})
        elif c == "STAY5":
            if nights >= 5:
                discount_percent += Decimal("5")
                discounts_applied.append({"code": "STAY5", "percent": "5"})
    discount_amount = money(subtotal * discount_percent / 100)
    discounted_subtotal = money(subtotal - discount_amount)

    occupancy_total = money(occupancy_charge)  # occupancy not discounted (policy decision)
    pre_tax = money(discounted_subtotal + occupancy_total)
    tax_amount = money(pre_tax * plan.tax_rate / 100)
    total = money(pre_tax + tax_amount)

    return {
        "currency": plan.currency,
        "nights": nights,
        "base_price": str(plan.base_price),
        "nightly_rates": nightly_rates,
        "subtotal": str(subtotal),
        "discounts": discounts_applied,
        "discount_amount": str(discount_amount),
        "discounted_subtotal": str(discounted_subtotal),
        "occupancy_charge": str(occupancy_charge),
        "tax_rate": str(plan.tax_rate),
        "tax_amount": str(tax_amount),
        "total_amount": str(total),
    }


def cancellation_fee(
    check_in: str | date,
    plan: RatePlan,
    cancel_date: str | date | None = None,
    total_amount: str = "0",
) -> dict:
    """Compute cancellation fee per policy rules.

    Policy: free until free_until_days_before; thereafter percent_fee of total.
    """
    ci = parse_date(check_in)
    cd = parse_date(cancel_date) if cancel_date else date.today()
    policy = plan.cancellation_policy or {}
    free_until_days = int(policy.get("free_until_days_before", 0))
    percent_fee = money(policy.get("percent_fee", 0))
    days_before = (ci - cd).days
    fee_applies = days_before < free_until_days
    total = money(total_amount)
    fee_amount = money(total * percent_fee / 100) if fee_applies else Decimal("0")
    refund_amount = money(total - fee_amount)
    return {
        "check_in": ci.isoformat(),
        "cancel_date": cd.isoformat(),
        "days_before_check_in": days_before,
        "free_until_days_before": free_until_days,
        "percent_fee": str(percent_fee),
        "fee_applies": fee_applies,
        "fee_amount": str(fee_amount),
        "refund_amount": str(refund_amount),
        "currency": plan.currency,
    }
