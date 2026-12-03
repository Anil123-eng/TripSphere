# Assessment 02 - Booking Backend APIs

## Objective
Implement search, availability, inventory hold, reservation, payment, cancellation, refund, and itinerary endpoints.

## Implementation
- `apps/api/src/modules/search/routes.ts` - Property search
- `apps/api/src/modules/inventory/routes.ts` - Availability
- `apps/api/src/modules/holds/routes.ts` - Inventory holds
- `apps/api/src/modules/reservations/routes.ts` - Reservations
- `apps/api/src/modules/payments/routes.ts` - Sandbox payments
- `apps/api/src/modules/cancellations/routes.ts` - Cancellations
- `apps/api/src/modules/refunds/routes.ts` - Refunds
- `apps/api/src/modules/itinerary/routes.ts` - Itinerary

## Validation
- Zod schemas on all request bodies
- Consistent error format: `{ error: { code, message, request_id } }`
- Request ID middleware on every request
- API versioning: `/api/v1/*`

## Tests
- `apps/api/tests/holds.test.ts` - Hold creation, overlap, inventory exhaustion
- `apps/api/tests/reservations.test.ts` - Reservation from hold, capacity, ownership, listing
- `apps/api/tests/payments.test.ts` - Success, duplicate, amount mismatch, failure
- `apps/api/tests/cancellations.test.ts` - Cancel, already cancelled, ownership

## Acceptance
All business behavior enforced by Express API + PostgreSQL, not frontend-simulated.
