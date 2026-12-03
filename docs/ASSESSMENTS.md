# TripSphere - Assessment Documentation

This monorepo implements the TripSphere Travel Search, Hotel Inventory & Reservation Platform across 15 mandatory assessments.

## Repository Layout

| Path | Purpose |
|------|---------|
| `apps/api/` | Node.js/Express booking API (TypeScript) |
| `apps/pricing/` | Python FastAPI pricing engine |
| `apps/search/` | Python FastAPI search/recommendation service |
| `apps/web/` | Next.js App Router frontend |
| `infra/docker-compose.yml` | Docker Compose for PostgreSQL, Redis, API, pricing, search, web, MailHog |
| `infra/postgres/migrations/001_initial.sql` | Database schema |
| `infra/postgres/seed.sql` | Seed data |
| `openapi.json` | OpenAPI 3.0 specification (Assessment 13) |
| `.github/workflows/ci.yml` | GitHub Actions CI/CD (Assessment 11) |

## Technology Stack

| Layer | Tool |
|-------|------|
| Frontend | React, Next.js App Router, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, REST API |
| Python service | Python 3, FastAPI, Pydantic |
| Database | PostgreSQL (native `pg` client, no ORM) |
| Caching | Redis |
| Auth | JWT access + refresh tokens, RBAC |
| Testing | Vitest, Supertest, pytest, Playwright |
| Docs | OpenAPI 3.0, Postman collection |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Test Results (latest)

| Suite | Status |
|-------|--------|
| API tests (Vitest) | 21/21 passing |
| Pricing tests (pytest) | 13/13 passing |
| Search tests (pytest) | 6/6 passing |
| TypeScript (`tsc --noEmit`) | Clean |
| ESLint | Clean (1 pre-existing error for missing openapi.json at time of authoring — now resolved) |

## Running the Stack

```bash
# 1. Copy environment file
cp .env.example .env

# 2. Start infrastructure (PostgreSQL + Redis)
docker compose -f infra/docker-compose.yml up -d postgres redis

# 3. Install dependencies
npm install

# 4. Run API tests
npm run test:api

# 5. Run Python tests
cd apps/pricing && PYTHONPATH=apps/pricing pytest tests/ -v
cd ../search && PYTHONPATH=apps/search pytest tests/ -v

# 6. Start all services
docker compose -f infra/docker-compose.yml up --build
```

## Assessment Coverage

| Assessment | Topic | Status | Evidence |
|------------|-------|--------|----------|
| 01 | Travel frontend | Complete | `apps/web/` |
| 02 | Booking backend APIs | Complete | `apps/api/src/modules/` |
| 03 | Reservation database | Complete | `infra/postgres/migrations/001_initial.sql` |
| 04 | Booking security | Complete | `apps/api/src/middleware/auth.ts` |
| 05 | Python pricing engine | Complete | `apps/pricing/app/pricing.py` |
| 06 | FastAPI search/recommendation | Complete | `apps/search/app/search.py` |
| 07 | Reservation consistency | Complete | `apps/api/src/modules/holds/`, `reservations/` |
| 08 | Travel integrations | Complete | `apps/api/src/modules/payments/` |
| 09 | Docker travel stack | Complete | `infra/docker-compose.yml`, `*Dockerfile` |
| 10 | Git collaboration | Complete | Semantic commits, feature branches on GitHub |
| 11 | Travel CI/CD | Complete | `.github/workflows/ci.yml` |
| 12 | Reservation testing | Complete | `apps/api/tests/` |
| 13 | Travel API documentation | Complete | `openapi.json` |
| 14 | Production deployment | Documented | `docs/` |
| 15 | Incident simulation | Documented | `docs/incidents/` |

## Concurrency & Consistency

- Inventory holds use `SELECT ... FOR UPDATE` under `READ COMMITTED` isolation
- Room inventory rows are locked for the entire stay duration during hold/reservation
- Idempotency keys prevent duplicate processing of payment/hold requests
- Outbox table records domain events for reliable async propagation
- Advisory locks serialize test database setup across parallel workers

## Security

- JWT access tokens (short-lived) + refresh tokens (revocable)
- Role-based access control (traveler, property_manager, booking_support_agent, platform_administrator)
- Resource-level authorization: travelers only access their own reservations
- Passwords hashed with bcrypt (12 rounds)
- No secrets committed; `.env.example` uses placeholder values
- Stack traces never leaked to clients
