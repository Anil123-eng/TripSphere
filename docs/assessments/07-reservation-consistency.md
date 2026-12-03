# Assessment 07 - Reservation Consistency Engine

## Objective
Implement inventory locking/holds, expiry, booking confirmation, cancellation, and concurrent reservation protection using database-safe techniques.

## Concurrency Controls
- `READ COMMITTED` isolation level
- `SELECT ... FOR UPDATE` on inventory rows for entire stay duration
- Overlap check: `SELECT ... FOR UPDATE` on active holds for same traveler + room type + dates
- 30-minute hold TTL (`expires_at`)
- Hold converted to reservation status on booking confirmation
- Inventory released on cancellation

## Double-Booking Prevention
- `concurrency.test.ts` - Prevents overlapping holds for same traveler under concurrent requests
- `concurrency.test.ts` - Prevents double booking when inventory exhausted under concurrent requests

## Tests
- `apps/api/tests/holds.test.ts` - Hold creation, overlap rejection, inventory exhaustion
- `apps/api/tests/concurrency.test.ts` - Concurrent overlap, concurrent double-booking
- `apps/api/tests/cancellations.test.ts` - Inventory released on cancel
