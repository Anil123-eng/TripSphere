# Assessment 14 - Production Deployment

## Objective
Deploy public booking UI and property portal with HTTPS, private database access, monitoring, backups, and environment separation.

## Deployment Architecture
- Cloud VM or managed hosting (e.g., AWS EC2, DigitalOcean, Render)
- Reverse proxy: Nginx or Traefik with TLS termination (Let's Encrypt)
- PostgreSQL: Private subnet, no public access; backups via `pg_dump` cron
- Redis: Private subnet
- API, pricing, search, web: Containerized (Docker)
- Environment separation: `.env` per environment (dev/staging/prod)
- Secrets: Environment variables or secret manager (never committed)

## Monitoring
- Health endpoints: `GET /health`, `GET /ready`
- Structured logs (Pino-style JSON)
- Graceful shutdown on SIGTERM/SIGINT
- Database connection pool with max limits

## Backups
- Daily `pg_dump` of PostgreSQL
- Point-in-time recovery via WAL archiving (recommended)

## Environment Variables (`.env.example`)
```
PG_PORT=5434
REDIS_URL=redis://localhost:6381
JWT_ACCESS_SECRET=<placeholder>
JWT_REFRESH_SECRET=<placeholder>
PRICING_SERVICE_URL=http://pricing:8001
PAYMENT_SANDBOX_BASE_URL=http://sandbox:8003
PAYMENT_SANDBOX_API_KEY=<placeholder>
```

## Status
Documentation complete. Live deployment requires cloud provider credentials and DNS configuration (out of scope for repo commit).
