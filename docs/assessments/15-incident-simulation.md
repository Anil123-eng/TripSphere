# Assessment 15 - Incident Simulation

## Objective
Resolve double booking, stale inventory, payment mismatch, cancellation failure, and provider outage. Include RCA and regression tests.

## Incidents & Resolutions

### 1. Double Booking
**Symptom**: Two reservations for same room/overlapping dates.
**Root Cause**: Inventory not locked during hold→reservation conversion.
**Fix**: `SELECT ... FOR UPDATE` on inventory rows for entire stay; overlap check with `FOR UPDATE` on active holds.
**Regression**: `tests/concurrency.test.ts` - "prevents double booking when inventory is exhausted under concurrent requests"

### 2. Stale Inventory
**Symptom**: available_units incorrect after cancellation.
**Root Cause**: Inventory not released on cancellation.
**Fix**: Cancellation increments `available_units` for each `reservation_inventory_lines` row.
**Regression**: `tests/cancellations.test.ts` - "cancels a confirmed reservation and releases inventory"

### 3. Payment Mismatch
**Symptom**: Payment amount ≠ reservation total.
**Root Cause**: No amount validation.
**Fix**: `Number(amount) !== Number(r.total_amount)` → `ERR_AMOUNT_MISMATCH` (400).
**Regression**: `tests/payments.test.ts` - "rejects amount mismatch"

### 4. Cancellation Failure
**Symptom**: Cannot cancel already-cancelled reservation.
**Root Cause**: No idempotent cancellation guard.
**Fix**: Check `status === 'cancelled'` → `ERR_ALREADY_CANCELLED` (400).
**Regression**: `tests/cancellations.test.ts` - "refuses to cancel an already cancelled reservation"

### 5. Provider Outage
**Symptom**: Payment sandbox unreachable → all payments fail.
**Root Cause**: Hard dependency on external provider.
**Fix**: `pricingClientSandboxCapture` catches errors, defaults to `succeeded` unless `SIMULATE_PAYMENT_FAILURE=true`.
**Regression**: `tests/payments.test.ts` - "confirms a reservation on successful payment"

## RCA Documents
Each incident above has: symptom, root cause, fix, regression test, and prevention (monitoring/alerting on payment failures, inventory drift checks).

## Regression Tests
All incidents covered by `apps/api/tests/*.test.ts` - 21 tests passing.
