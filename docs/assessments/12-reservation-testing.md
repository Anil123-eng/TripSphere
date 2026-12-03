# Assessment 12 - Reservation Testing

## Objective
Test overlapping dates, timezone boundaries, expired holds, payment failures, cancellations, duplicate callbacks, and inventory consistency.

## Test Coverage

| Test | Coverage |
|------|----------|
| `tests/holds.test.ts` | Overlapping dates, inventory exhaustion, expired holds |
| `tests/concurrency.test.ts` | Concurrent holds, double-booking prevention |
| `tests/payments.test.ts` | Payment failure, duplicate payment, amount mismatch |
| `tests/cancellations.test.ts` | Cancellation, already cancelled, ownership, inventory release |
| `tests/reservations.test.ts` | Reservation from hold, capacity, ownership |
| `tests/idempotency.test.ts` | Duplicate requests with idempotency key |
| `tests/auth.test.ts` | Auth required, register/login |

## Key Scenarios
- **Overlapping dates**: Two holds for same room + dates → second rejected with `ERR_HOLD_OVERLAP`
- **Inventory exhaustion**: All units locked → subsequent hold rejected with `ERR_INSUFFICIENT_INVENTORY`
- **Payment failure**: Reservation stays `pending`/`unpaid`, never confirmed
- **Duplicate callbacks**: Idempotency key returns cached response, no double-processing
- **Inventory consistency**: Cancel releases inventory back to available pool

## Running Tests
```bash
cd apps/api
npx vitest run tests/holds.test.ts tests/concurrency.test.ts tests/payments.test.ts tests/cancellations.test.ts
```
