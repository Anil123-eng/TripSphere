# Assessment 03 - Reservation Database

## Objective
Model properties, room types, date-based inventory, rate plans, reservations, guests, payment references, holds, and cancellation policies.

## Schema
- `infra/postgres/migrations/001_initial.sql` - Full DDL
- `infra/postgres/seed.sql` - Seed data

## Key Entities
- `roles` - traveler, property_manager, booking_support_agent, platform_administrator
- `users` - authenticated accounts with role FK
- `properties` - hotels/listings
- `room_types` - room categories per property
- `rate_plans` - pricing plans per room type
- `cancellation_policies` - rules with free_until_days_before, percent_fee
- `inventory` - date-based availability (total_units, available_units, version)
- `inventory_holds` - temporary holds with TTL
- `hold_inventory_lines` - per-date lock lines
- `reservations` - confirmed bookings with booking_reference
- `reservation_inventory_lines` - consumed inventory per date
- `payments` - sandbox payment records
- `refunds` - refund records
- `outbox` - domain events for async propagation
- `idempotency_keys` - idempotency storage

## Concurrency
- `READ COMMITTED` isolation + `SELECT ... FOR UPDATE` on inventory rows
- `version` column on inventory for optimistic concurrency
- `TRUNCATE`/`DELETE` ordering respects FK constraints

## Tests
- Database migrations applied idempotently in test setup
- Seed data inserted with `ON CONFLICT` / `WHERE NOT EXISTS`
