from typing import Optional
from fastapi import FastAPI, HTTPException
from app.search import PropertyInput, SearchRequest, rank_properties, destination_analytics, SearchResult

app = FastAPI(title="TripSphere Search Service", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "ok", "service": "search"}


@app.get("/ready")
def ready():
    return {"status": "ready", "service": "search"}


@app.get("/search/properties")
def search_properties(
    destination: Optional[str] = None,
    check_in: Optional[str] = None,
    check_out: Optional[str] = None,
    guests: Optional[int] = None,
    page: int = 1,
    limit: int = 20,
):
    # In this bounded service the candidate property list is supplied by the
    # booking API (source of truth). For the standalone demo we rank a small
    # built-in catalog; in production this list comes from the property service.
    catalog = [
        {"id": "p-1", "name": "Seaside Resort", "city": "Malibu", "country": "United States", "rating": 4.8, "price_per_night": 320.0, "created_at": "2026-01-10"},
        {"id": "p-2", "name": "City Center Hotel", "city": "New York", "country": "United States", "rating": 4.2, "price_per_night": 195.0, "created_at": "2026-03-05"},
        {"id": "p-3", "name": "Beachside Inn", "city": "Malibu", "country": "United States", "rating": 4.0, "price_per_night": 180.0, "created_at": "2025-11-02"},
        {"id": "p-4", "name": "Plaza Hotel", "city": "New York", "country": "United States", "rating": 4.9, "price_per_night": 450.0, "created_at": "2026-06-01"},
    ]
    ranked = rank_properties(catalog, destination=destination, check_in=check_in, check_out=check_out, guests=guests)
    start = (page - 1) * limit
    page_items = ranked[start : start + limit]
    return {
        "properties": [SearchResult(**p).model_dump() for p in page_items],
        "page": page,
        "limit": limit,
        "total": len(ranked),
        "ranking_assumptions": "score = 0.40*relevance + 0.30*rating + 0.20*price_competitiveness + 0.10*recency",
    }


@app.get("/analytics/destinations/{destination}")
def analytics(destination: str):
    catalog = [
        {"id": "p-1", "name": "Seaside Resort", "city": "Malibu", "country": "United States", "rating": 4.8, "price_per_night": 320.0, "created_at": "2026-01-10"},
        {"id": "p-3", "name": "Beachside Inn", "city": "Malibu", "country": "United States", "rating": 4.0, "price_per_night": 180.0, "created_at": "2025-11-02"},
        {"id": "p-2", "name": "City Center Hotel", "city": "New York", "country": "United States", "rating": 4.2, "price_per_night": 195.0, "created_at": "2026-03-05"},
        {"id": "p-4", "name": "Plaza Hotel", "city": "New York", "country": "United States", "rating": 4.9, "price_per_night": 450.0, "created_at": "2026-06-01"},
    ]
    return destination_analytics(catalog, destination)
