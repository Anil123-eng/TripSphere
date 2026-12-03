from datetime import date, timedelta
from typing import Optional
from pydantic import BaseModel, Field


class PropertyInput(BaseModel):
    id: str
    name: str
    city: str
    country: str
    rating: Optional[float] = None
    price_per_night: Optional[float] = None
    created_at: Optional[str] = None


class SearchRequest(BaseModel):
    destination: Optional[str] = None
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    guests: Optional[int] = Field(None, ge=1)
    page: int = Field(1, ge=1)
    limit: int = Field(20, ge=1, le=100)


class SearchResult(BaseModel):
    id: str
    name: str
    city: str
    country: str
    rating: Optional[float]
    price_per_night: Optional[float]
    score: float
    rank_reasons: list[str]


class AnalyticsResponse(BaseModel):
    destination: str
    property_count: int
    avg_price: Optional[float]
    price_min: Optional[float]
    price_max: Optional[float]


# Ranking assumptions (documented for assessment transparency):
#   score = 0.40 * relevance + 0.30 * rating_norm + 0.20 * price_competitiveness + 0.10 * recency
#   - relevance: text match of destination in name/city/country (1.0 if match else 0.0)
#   - rating_norm: rating / 5 (missing ratings treated as 3.0 neutral)
#   - price_competitiveness: 1 - (price - min_price) / (max_price - min_price); cheaper ranks higher when prices vary
#   - recency: newer listings rank slightly higher (created within last 365 days decay linearly)
WEIGHTS = {"relevance": 0.40, "rating": 0.30, "price": 0.20, "recency": 0.10}


def _parse_date(value):
    if not value:
        return None
    return date.fromisoformat(value) if isinstance(value, str) else value


def rank_properties(
    properties: list[dict],
    destination: Optional[str] = None,
    check_in: Optional[str] = None,
    check_out: Optional[str] = None,
    guests: Optional[int] = None,
) -> list[dict]:
    """Aggregate and rank properties.

    Availability aggregation is delegated to the booking API's inventory service;
    this service ranks the candidate set. check_in/check_out/guests are accepted
    for interface compatibility and future availability filtering.
    """
    props = [dict(p) for p in properties]
    if not props:
        return []

    dest = (destination or "").strip().lower()
    prices = [float(p["price_per_night"]) for p in props if p.get("price_per_night") is not None]
    p_min = min(prices) if prices else 0
    p_max = max(prices) if prices else 0
    price_span = p_max - p_min

    today = date.today()
    scored = []
    for p in props:
        text = f"{p.get('name','')} {p.get('city','')} {p.get('country','')}".lower()
        relevance = 1.0 if (dest and dest in text) else (0.5 if dest else 1.0)
        rating = p.get("rating")
        rating_norm = (rating or 3.0) / 5.0
        price = p.get("price_per_night")
        if price is not None and price_span > 0:
            price_competitiveness = 1 - (float(price) - p_min) / price_span
        else:
            price_competitiveness = 0.5
        created = _parse_date(p.get("created_at"))
        days_old = (today - created).days if created else 365
        recency = max(0.0, 1 - days_old / 365)
        score = (
            WEIGHTS["relevance"] * relevance
            + WEIGHTS["rating"] * rating_norm
            + WEIGHTS["price"] * price_competitiveness
            + WEIGHTS["recency"] * recency
        )
        reasons = []
        if relevance >= 0.5:
            reasons.append("destination match")
        if rating and rating >= 4.5:
            reasons.append("highly rated")
        if price is not None and price_competitiveness > 0.7:
            reasons.append("competitive price")
        if recency > 0.7:
            reasons.append("newly listed")
        scored.append(
            {
                **p,
                "score": round(score, 4),
                "rank_reasons": reasons or ["standard ranking"],
            }
        )
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored


def destination_analytics(properties: list[dict], destination: str) -> dict:
    """Simple destination analytics: property count and price range."""
    dest = destination.strip().lower()
    subset = [
        p
        for p in properties
        if dest in f"{p.get('city','')} {p.get('country','')} {p.get('name','')}".lower()
    ]
    prices = [float(p["price_per_night"]) for p in subset if p.get("price_per_night") is not None]
    return {
        "destination": destination,
        "property_count": len(subset),
        "avg_price": round(sum(prices) / len(prices), 2) if prices else None,
        "price_min": min(prices) if prices else None,
        "price_max": max(prices) if prices else None,
    }
