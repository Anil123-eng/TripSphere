-- TripSphere reservation database schema
-- System of record: PostgreSQL.
-- Concurrency model: READ COMMITTED + explicit SELECT ... FOR UPDATE on inventory
-- rows inside transactions for hold/reservation creation, preventing double
-- booking without serializable abort storms. Idempotency keys make mutation
-- endpoints retry-safe.

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;

-- Roles for RBAC (resource-level authorization enforced in the API layer)
CREATE TABLE IF NOT EXISTS roles (
    id            SMALLINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    name          VARCHAR(32) NOT NULL UNIQUE,
    description   TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO roles (name, description) VALUES
    ('traveler', 'Guest who searches properties and makes reservations'),
    ('property_manager', 'Staff who manage property inventory and reservations'),
    ('booking_support_agent', 'Support staff who can view and assist with any booking'),
    ('platform_administrator', 'Full platform access')
ON CONFLICT (name) DO NOTHING;

-- Platform accounts
CREATE TABLE IF NOT EXISTS users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    role_id        SMALLINT NOT NULL REFERENCES roles(id),
    is_active      BOOLEAN NOT NULL DEFAULT true,
    email_verified BOOLEAN NOT NULL DEFAULT false,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    first_name  VARCHAR(100),
    last_name   VARCHAR(100),
    phone       VARCHAR(32),
    locale      VARCHAR(8) DEFAULT 'en',
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Properties listed on the platform (owned/managed by property managers)
CREATE TABLE IF NOT EXISTS properties (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    manager_id     UUID NOT NULL REFERENCES users(id),
    name           VARCHAR(200) NOT NULL,
    slug           VARCHAR(200) NOT NULL UNIQUE,
    description    TEXT,
    address        VARCHAR(300),
    city           VARCHAR(100),
    country        VARCHAR(100),
    country_code   CHAR(2),
    latitude       NUMERIC(9, 6),
    longitude      NUMERIC(9, 6),
    check_in_time  TIME DEFAULT '15:00',
    check_out_time TIME DEFAULT '11:00',
    status         VARCHAR(32) NOT NULL DEFAULT 'active', -- active | inactive
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_properties_manager ON properties(manager_id);
CREATE INDEX IF NOT EXISTS idx_properties_city_country ON properties(city, country);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);

-- Room types within a property
CREATE TABLE IF NOT EXISTS room_types (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    name           VARCHAR(100) NOT NULL,
    description    TEXT,
    capacity       SMALLINT NOT NULL DEFAULT 2,
    base_occupancy SMALLINT NOT NULL DEFAULT 2,
    max_occupancy  SMALLINT NOT NULL DEFAULT 4,
    total_units    SMALLINT NOT NULL DEFAULT 1,
    amenities      JSONB NOT NULL DEFAULT '[]',
    status         VARCHAR(32) NOT NULL DEFAULT 'active', -- active | inactive | maintenance
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_capacity CHECK (capacity > 0),
    CONSTRAINT chk_total_units CHECK (total_units > 0)
);

CREATE INDEX IF NOT EXISTS idx_room_types_property ON room_types(property_id);
CREATE INDEX IF NOT EXISTS idx_room_types_status ON room_types(status);

-- Cancellation rules referenced by rate plans
CREATE TABLE IF NOT EXISTS cancellation_policies (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    rules       JSONB NOT NULL DEFAULT '{}', -- { free_until_days_before, percent_fee, ... }
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rate plans per room type
CREATE TABLE IF NOT EXISTS rate_plans (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_type_id        UUID NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    name                VARCHAR(100) NOT NULL,
    description         TEXT,
    base_price          NUMERIC(12, 2) NOT NULL,
    currency            CHAR(3) NOT NULL DEFAULT 'USD',
    cancellation_policy_id UUID REFERENCES cancellation_policies(id),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_base_price CHECK (base_price >= 0)
);

CREATE INDEX IF NOT EXISTS idx_rate_plans_room_type ON rate_plans(room_type_id);

-- Seasonal / date-specific rate overrides
CREATE TABLE IF NOT EXISTS seasonal_rates (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_plan_id          UUID NOT NULL REFERENCES rate_plans(id) ON DELETE CASCADE,
    start_date            DATE NOT NULL,
    end_date              DATE NOT NULL,
    price_override        NUMERIC(12, 2), -- if set, replaces base_price for the window
    price_adjustment_pct  NUMERIC(5, 2),  -- if set, percent adjustment of base_price
    min_stay              SMALLINT DEFAULT 1,
    max_stay              SMALLINT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_seasonal_dates CHECK (start_date <= end_date),
    CONSTRAINT chk_seasonal_price CHECK (
        (price_override IS NULL OR price_override >= 0) AND
        (price_adjustment_pct IS NULL OR price_adjustment_pct >= 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_seasonal_rates_plan_dates ON seasonal_rates(rate_plan_id, start_date, end_date);

-- Date-based inventory: one row per room type per calendar date.
-- available_units is decremented by confirmed reservations and by active holds.
CREATE TABLE IF NOT EXISTS inventory (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_type_id   UUID NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    date           DATE NOT NULL,
    total_units    SMALLINT NOT NULL DEFAULT 0,
    available_units SMALLINT NOT NULL DEFAULT 0,
    version        INTEGER NOT NULL DEFAULT 1, -- optimistic concurrency counter
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_inventory_units CHECK (total_units >= 0 AND available_units >= 0),
    CONSTRAINT chk_inventory_available_lte_total CHECK (available_units <= total_units),
    UNIQUE (room_type_id, date)
);

CREATE INDEX IF NOT EXISTS idx_inventory_room_date ON inventory(room_type_id, date);

-- Temporary holds on inventory with TTL. Converted into reservations on payment.
CREATE TABLE IF NOT EXISTS inventory_holds (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hold_reference VARCHAR(32) NOT NULL UNIQUE,
    traveler_id    UUID NOT NULL REFERENCES users(id),
    room_type_id   UUID NOT NULL REFERENCES room_types(id),
    check_in_date  DATE NOT NULL,
    check_out_date DATE NOT NULL,
    status         VARCHAR(32) NOT NULL DEFAULT 'active', -- active | expired | converted | released
    expires_at     TIMESTAMPTZ NOT NULL,
    idempotency_key VARCHAR(255),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_hold_dates CHECK (check_in_date < check_out_date)
);

CREATE INDEX IF NOT EXISTS idx_holds_traveler ON inventory_holds(traveler_id, status);
CREATE INDEX IF NOT EXISTS idx_holds_room_status ON inventory_holds(room_type_id, status);
CREATE INDEX IF NOT EXISTS idx_holds_expires_at ON inventory_holds(expires_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_holds_idempotency ON inventory_holds(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Per-date lock lines for a hold (which dates are locked and how many units)
CREATE TABLE IF NOT EXISTS hold_inventory_lines (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hold_id       UUID NOT NULL REFERENCES inventory_holds(id) ON DELETE CASCADE,
    date          DATE NOT NULL,
    units_locked  SMALLINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_hold_line_units CHECK (units_locked > 0),
    UNIQUE (hold_id, date)
);

CREATE INDEX IF NOT EXISTS idx_hold_lines_hold ON hold_inventory_lines(hold_id);

-- Reservations (bookings). Created from a converted hold or directly.
CREATE TABLE IF NOT EXISTS reservations (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_reference  VARCHAR(16) NOT NULL UNIQUE,
    traveler_id        UUID NOT NULL REFERENCES users(id),
    property_id        UUID NOT NULL REFERENCES properties(id),
    room_type_id       UUID NOT NULL REFERENCES room_types(id),
    check_in_date      DATE NOT NULL,
    check_out_date     DATE NOT NULL,
    guest_count        SMALLINT NOT NULL DEFAULT 1,
    status             VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | confirmed | cancelled | no_show
    total_amount       NUMERIC(12, 2) NOT NULL,
    currency           CHAR(3) NOT NULL DEFAULT 'USD',
    payment_status     VARCHAR(32) NOT NULL DEFAULT 'unpaid', -- unpaid | paid | partially_refunded | refunded
    cancellation_policy_id UUID REFERENCES cancellation_policies(id),
    idempotency_key    VARCHAR(255),
    confirmed_at       TIMESTAMPTZ,
    cancelled_at       TIMESTAMPTZ,
    version            INTEGER NOT NULL DEFAULT 1,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_res_dates CHECK (check_in_date < check_out_date),
    CONSTRAINT chk_res_amount CHECK (total_amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_reservations_traveler ON reservations(traveler_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_reference ON reservations(booking_reference);
CREATE INDEX IF NOT EXISTS idx_reservations_idempotency ON reservations(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reservations_room_dates ON reservations(room_type_id, check_in_date, check_out_date);

-- Per-date consumed units for a reservation (inventory consumption record)
CREATE TABLE IF NOT EXISTS reservation_inventory_lines (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    date           DATE NOT NULL,
    units_consumed SMALLINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_res_line_units CHECK (units_consumed > 0),
    UNIQUE (reservation_id, date)
);

CREATE INDEX IF NOT EXISTS idx_res_lines_reservation ON reservation_inventory_lines(reservation_id);

-- Travelers staying in a reservation
CREATE TABLE IF NOT EXISTS guests (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    first_name     VARCHAR(100) NOT NULL,
    last_name      VARCHAR(100) NOT NULL,
    email          VARCHAR(255),
    is_primary     BOOLEAN NOT NULL DEFAULT false,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guests_reservation ON guests(reservation_id);

-- Payment records against a reservation (sandbox provider integration)
CREATE TABLE IF NOT EXISTS payments (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_reference  VARCHAR(32) NOT NULL UNIQUE,
    reservation_id     UUID NOT NULL REFERENCES reservations(id),
    provider           VARCHAR(64) NOT NULL DEFAULT 'sandbox',
    provider_payment_id VARCHAR(255),
    amount             NUMERIC(12, 2) NOT NULL,
    currency           CHAR(3) NOT NULL DEFAULT 'USD',
    status             VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | succeeded | failed | refunded | partially_refunded
    idempotency_key    VARCHAR(255),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_payment_amount CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments(reservation_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_idempotency ON payments(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Refunds against payments
CREATE TABLE IF NOT EXISTS refunds (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_reference   VARCHAR(32) NOT NULL UNIQUE,
    payment_id         UUID NOT NULL REFERENCES payments(id),
    amount             NUMERIC(12, 2) NOT NULL,
    currency           CHAR(3) NOT NULL DEFAULT 'USD',
    reason             VARCHAR(200),
    status             VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | succeeded | failed
    idempotency_key    VARCHAR(255),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_refund_amount CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS idx_refunds_payment ON refunds(payment_id, status);
CREATE INDEX IF NOT EXISTS idx_refunds_idempotency ON refunds(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Outbox for reliable event delivery (notifications, cache invalidation)
CREATE TABLE IF NOT EXISTS outbox (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id   UUID NOT NULL,
    event_type     VARCHAR(100) NOT NULL,
    payload        JSONB NOT NULL DEFAULT '{}',
    status         VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | published | failed
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at   TIMESTAMPTZ,
    retry_count    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_outbox_status_created ON outbox(status, created_at);

-- Idempotency store: caches responses for mutation endpoints
CREATE TABLE IF NOT EXISTS idempotency_keys (
    key           VARCHAR(255) PRIMARY KEY,
    user_id       UUID REFERENCES users(id),
    endpoint      VARCHAR(255) NOT NULL,
    request_hash  VARCHAR(64) NOT NULL,
    response_status SMALLINT NOT NULL,
    response_body JSONB NOT NULL DEFAULT '{}',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at    TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_idempotency_user_endpoint ON idempotency_keys(user_id, endpoint);
CREATE INDEX IF NOT EXISTS idx_idempotency_expires ON idempotency_keys(expires_at);

-- Notifications (email / in-app / SMS)
CREATE TABLE IF NOT EXISTS notifications (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type           VARCHAR(64) NOT NULL,
    channel        VARCHAR(32) NOT NULL DEFAULT 'email',
    template       VARCHAR(100),
    recipient      VARCHAR(255),
    status         VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | sent | failed
    payload        JSONB NOT NULL DEFAULT '{}',
    sent_at        TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);

-- Helper: generate short booking/payment references
CREATE OR REPLACE FUNCTION short_reference(prefix VARCHAR)
RETURNS VARCHAR LANGUAGE plpgsql AS $$
DECLARE
    rnd VARCHAR;
BEGIN
    LOOP
        rnd := prefix || upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 10));
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM reservations WHERE booking_reference = rnd
            UNION ALL
            SELECT 1 FROM inventory_holds WHERE hold_reference = rnd
            UNION ALL
            SELECT 1 FROM payments WHERE payment_reference = rnd
            UNION ALL
            SELECT 1 FROM refunds WHERE refund_reference = rnd
        );
    END LOOP;
    RETURN rnd;
END;
$$;

COMMENT ON TABLE inventory IS 'One row per room type per calendar date; available_units is the source of truth for sellable units.';
COMMENT ON TABLE inventory_holds IS 'TTL hold on inventory; expires release units back automatically.';
COMMENT ON TABLE idempotency_keys IS 'Caches idempotent mutation responses keyed by Idempotency-Key header.';
