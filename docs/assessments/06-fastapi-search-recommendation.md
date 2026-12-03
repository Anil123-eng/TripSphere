# Assessment 06 - FastAPI Search/Recommendation

## Objective
Build availability aggregation, property search, ranking, and destination analytics with documented ranking assumptions.

## Implementation
- `apps/search/app/search.py` - Search engine (rank_properties, destination_analytics)
- `apps/search/app/main.py` - FastAPI app with `/search/properties` endpoint

## Ranking Assumptions
1. Destination match (exact city/country) ranked highest
2. Price ascending within destination matches
3. Rating descending as tiebreaker
4. Non-matching destinations ranked below matches by price

## Features
- Property search with destination, dates, guests filters
- Pagination (page/limit)
- Destination analytics (average price, property count)
- Deterministic ranking

## Tests
- `apps/search/tests/test_search.py` - 6 tests (search by destination, empty, pagination, analytics, analytics endpoint, ranking deterministic)
