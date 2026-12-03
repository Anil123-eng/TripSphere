# Assessment 11 - Travel CI/CD

## Objective
Automate unit, integration, concurrency, and end-to-end tests, security scans, image builds, staging, and release approvals.

## Implementation
- `.github/workflows/ci.yml` - GitHub Actions workflow

## Jobs
1. `lint-and-typecheck` - ESLint + `tsc --noEmit` (with PostgreSQL + Redis services)
2. `api-tests` - Serial Vitest test suite (7 files, 21 tests)
3. `pricing-tests` - pytest for pricing engine (13 tests)
4. `search-tests` - pytest for search service (6 tests)
5. `docker-build` - Build all Docker images (depends on lint + tests)

## Triggers
- Push to `main`
- Pull request to `main`

## Environment
- No secrets committed; `.env.example` uses placeholder values
- CI uses service containers for PostgreSQL and Redis
