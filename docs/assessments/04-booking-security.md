# Assessment 04 - Booking Security

## Objective
Implement booking ownership, secure traveler data, property staff permissions, payment status verification, and safe access to booking references.

## Implementation
- `apps/api/src/middleware/auth.ts` - JWT authenticate, requireRole, canAccessReservation
- `apps/api/src/middleware/idempotency.ts` - Idempotency key middleware
- `apps/api/src/middleware/error-handler.ts` - Consistent errors, no stack trace leakage

## Auth Model
- JWT access token (short-lived) + refresh token (revocable)
- RBAC: traveler, property_manager, booking_support_agent, platform_administrator
- Resource-level: travelers access only their own reservations (`canAccessReservation`)
- Passwords: bcrypt with 12 rounds

## Security Properties
- No credentials or stack traces in responses
- `x-idempotency-replayed` header on duplicate requests
- All untrusted input validated with Zod
- Authorization checked before any mutation

## Tests
- `tests/auth.test.ts` - Register, login, auth required
- Ownership enforced in holds, reservations, payments, cancellations tests
