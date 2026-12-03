"""TripSphere search service tests."""

from datetime import date, timedelta
from fastapi.testclient import TestClient

from app.main import app
from app.search import rank_properties, destination_analytics

client = TestClient(app)

CATALOG = [
    {"id": "p-1", "name": "Seaside Resort", "city": "Malibu", "country": "United States", "rating": 4.8, "price_per_night": 320.0, "created_at": "2026-01-10"},
    {"id": "p-2", "name": "City Center Hotel", "city": "New York", "country": "United States", "rating": 4.2, "price_per_night": 195.0, "created_at": "2026-03-05"},
    {"id": "p-3", "name": "Beachside Inn", "city": "Malibu", "country": "United States", "rating": 4.0, "price_per_night": 180.0, "created_at": "2025-11-02"},
    {"id": "p-4", "name": "Plaza Hotel", "city": "New York", "country": "United States", "rating": 4.9, "price_per_night": 450.0, "created_at": "2026-06-01"},
]


def test_search_by_destination():
    results = rank_properties(CATALOG, destination="Malibu")
    assert len(results) == 4
    malibu = [r for r in results if r["city"] == "Malibu"]
    assert len(malibu) == 2
    # Malibu properties should outrank New York ones due to relevance weight
    assert results[0]["city"] == "Malibu"
    assert all("destination match" in r["rank_reasons"] for r in malibu)


def test_search_empty():
    assert rank_properties([], destination="Paris") == []


def test_pagination():
    response = client.get("/search/properties", params={"page": 1, "limit": 2})
    assert response.status_code == 200
    data = response.json()
    assert len(data["properties"]) == 2
    assert data["total"] == 4


def test_analytics():
    analytics = destination_analytics(CATALOG, "Malibu")
    assert analytics["destination"] == "Malibu"
    assert analytics["property_count"] == 2
    assert analytics["price_min"] == 180.0
    assert analytics["price_max"] == 320.0
    assert analytics["avg_price"] == 250.0


def test_analytics_endpoint():
    response = client.get("/analytics/destinations/Malibu")
    assert response.status_code == 200
    assert response.json()["property_count"] == 2


def test_ranking_deterministic():
    a = rank_properties(CATALOG, destination="New York")
    b = rank_properties(CATALOG, destination="New York")
    assert a == b
