# Assessment 09 - Docker Travel Stack

## Objective
Containerize frontend, booking API, pricing/search services, PostgreSQL, Redis, and workers with health checks and persistent data.

## Implementation
- `infra/docker-compose.yml` - PostgreSQL (5434), Redis (6381), pricing, search, API, web, MailHog
- `apps/api/Dockerfile` - Express API
- `apps/pricing/Dockerfile` - FastAPI pricing
- `apps/search/Dockerfile` - FastAPI search
- `apps/web/Dockerfile` - Next.js frontend
- `.env.example` - Environment variables (no secrets)

## Ports
- PostgreSQL: 5434 (mapped to 5432 inside)
- Redis: 6381 (mapped to 6379 inside)
- API: 4000
- Pricing: 8001
- Search: 8002
- Web: 3000
- MailHog: 8025

## Health Checks
- PostgreSQL: `pg_isready`
- Redis: `redis-cli ping`

## Usage
```bash
docker compose -f infra/docker-compose.yml up --build
```
