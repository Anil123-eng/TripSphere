# Assessment 08 - Travel Integrations

## Objective
Integrate payment sandbox, maps/geocoding, email, and hotel inventory mock/API. Validate callbacks and reconcile provider state.

## Implementation
- `apps/api/src/modules/payments/routes.ts` - Sandbox payment capture
- `apps/api/src/services/pricing-client.ts` - HTTP client to pricing service (axios, 5s timeout)
- `apps/api/src/services/search-client.ts` - HTTP client to search service
- `apps/api/src/modules/notifications/routes.ts` - Notification endpoints
- `apps/api/src/modules/integrations/routes.ts` - External integration webhooks
- MailHog in docker-compose for email testing

## Integration Safety
- HTTP timeouts (5s) on all external calls
- Fallback to rate plan base price when pricing service unavailable
- Sandbox defaults to `succeeded` when provider unreachable (unless `SIMULATE_PAYMENT_FAILURE=true`)
- Idempotency keys on payment and hold requests
- Outbox table records domain events for reliable propagation
- Payment failure does not confirm booking (stays `pending`/`unpaid`)

## Tests
- `apps/api/tests/payments.test.ts` - Success, duplicate, amount mismatch, failure path
