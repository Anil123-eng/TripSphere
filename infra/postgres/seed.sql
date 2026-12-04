-- TripSphere seed data (development / demo)
-- Run against a fresh database after 001_initial.sql

\set traveler_email traveler@example.com
\set manager_email manager@example.com
\set support_email support@example.com
\set admin_email admin@example.com

DO $$
DECLARE
    r_traveler UUID;
    r_manager  UUID;
    r_support  UUID;
    r_admin    UUID;
    p_coastal  UUID;
    p_city     UUID;
    rt_deluxe  UUID;
    rt_suite   UUID;
    cp_flex    UUID;
    cp_strict  UUID;
    rp_deluxe  UUID;
    rp_suite   UUID;
    d          DATE;
BEGIN
    -- Clean slate (dev only)
    DELETE FROM notifications;
    DELETE FROM outbox;
    DELETE FROM idempotency_keys;
    DELETE FROM refunds;
    DELETE FROM payments;
    DELETE FROM guests;
    DELETE FROM reservation_inventory_lines;
    DELETE FROM reservations;
    DELETE FROM hold_inventory_lines;
    DELETE FROM inventory_holds;
    DELETE FROM inventory;
    DELETE FROM seasonal_rates;
    DELETE FROM rate_plans;
    DELETE FROM cancellation_policies;
    DELETE FROM room_types;
    DELETE FROM properties;
    DELETE FROM user_profiles;
    DELETE FROM users;
    DELETE FROM roles;

    INSERT INTO roles (name, description) VALUES
        ('traveler', 'Guest who searches properties and makes reservations'),
        ('property_manager', 'Staff who manage property inventory and reservations'),
        ('booking_support_agent', 'Support staff who can view and assist with any booking'),
        ('platform_administrator', 'Full platform access')
    ON CONFLICT (name) DO NOTHING;

    INSERT INTO users (email, password_hash, role_id) VALUES
        ('traveler@example.com',  crypt('password', gen_salt('bf')), (SELECT id FROM roles WHERE name = 'traveler')),
        ('manager@example.com',   crypt('password', gen_salt('bf')), (SELECT id FROM roles WHERE name = 'property_manager')),
        ('support@example.com',   crypt('password', gen_salt('bf')), (SELECT id FROM roles WHERE name = 'booking_support_agent')),
        ('admin@example.com',     crypt('password', gen_salt('bf')), (SELECT id FROM roles WHERE name = 'platform_administrator'));


    SELECT id INTO r_traveler FROM users WHERE email = 'traveler@example.com' LIMIT 1;
    SELECT id INTO r_manager  FROM users WHERE email = 'manager@example.com' LIMIT 1;
    SELECT id INTO r_support  FROM users WHERE email = 'support@example.com' LIMIT 1;
    SELECT id INTO r_admin    FROM users WHERE email = 'admin@example.com' LIMIT 1;

    INSERT INTO user_profiles (user_id, first_name, last_name, phone) VALUES
        (r_traveler, 'Alex', 'Traveler', '+1-555-0101'),
        (r_manager,  'Sam',  'Manager',   '+1-555-0102'),
        (r_support,  'Casey','Support',   '+1-555-0103'),
        (r_admin,    'Pat',  'Admin',     '+1-555-0104');

    INSERT INTO properties (manager_id, name, slug, description, address, city, country, country_code, latitude, longitude)
    VALUES
        (r_manager, 'Seaside Resort', 'seaside-resort', 'Oceanfront resort with private beach.', '1 Ocean Drive', 'Malibu', 'United States', 'US', 34.0259, -118.7798),
        (r_manager, 'City Center Hotel', 'city-center-hotel', 'Business hotel in the heart of the city.', '50 Main Street', 'New York', 'United States', 'US', 40.7128, -74.0060)
    RETURNING id INTO p_coastal; -- again only first

    SELECT id INTO p_coastal FROM properties WHERE slug = 'seaside-resort';
    SELECT id INTO p_city    FROM properties WHERE slug = 'city-center-hotel';

    INSERT INTO room_types (property_id, name, description, capacity, base_occupancy, max_occupancy, total_units, amenities)
    VALUES
        (p_coastal, 'Deluxe Ocean View', 'King room with ocean view balcony.', 2, 2, 2, 10, '["wifi","ocean view","king bed","balcony"]'),
        (p_coastal, 'Seaside Suite', 'Two-room suite with living area and ocean view.', 4, 2, 4, 4, '["wifi","ocean view","king bed","living area","minibar"]'),
        (p_city,    'Deluxe King',       'Quiet king room, high floor.', 2, 2, 2, 15, '["wifi","king bed","city view","work desk"]')
    RETURNING id INTO rt_deluxe;

    SELECT id INTO rt_deluxe FROM room_types WHERE name = 'Deluxe Ocean View' AND property_id = p_coastal;
    SELECT id INTO rt_suite  FROM room_types WHERE name = 'Seaside Suite' AND property_id = p_coastal;

    INSERT INTO cancellation_policies (name, description, rules) VALUES
        ('Flexible', 'Free cancellation until 1 day before check-in.', '{"free_until_days_before": 1, "percent_fee": 0}'),
        ('Strict',   'Free cancellation until 7 days before check-in; 50%% fee after.', '{"free_until_days_before": 7, "percent_fee": 50}')
    RETURNING id INTO cp_flex;

    SELECT id INTO cp_flex FROM cancellation_policies WHERE name = 'Flexible';
    SELECT id INTO cp_strict FROM cancellation_policies WHERE name = 'Strict';

    INSERT INTO rate_plans (room_type_id, name, base_price, currency, cancellation_policy_id)
    VALUES
        (rt_deluxe, 'Standard', 250.00, 'USD', cp_flex),
        (rt_suite,  'Standard', 450.00, 'USD', cp_strict)
    RETURNING id INTO rp_deluxe;

    SELECT id INTO rp_deluxe FROM rate_plans WHERE name = 'Standard' AND room_type_id = rt_deluxe;

    INSERT INTO seasonal_rates (rate_plan_id, start_date, end_date, price_override, price_adjustment_pct, min_stay)
    VALUES
        (rp_deluxe, (SELECT max(date) FROM generate_series(CURRENT_DATE, CURRENT_DATE + 89, interval '1 day') AS g(date)) - interval '89 days', CURRENT_DATE + 14, 320.00, NULL, 2),
        (rp_deluxe, CURRENT_DATE + 15, CURRENT_DATE + 89, NULL, 10.00, 1)
    ;

    -- Inventory for the next 90 days for all room types
    FOR d IN SELECT generate_series(CURRENT_DATE, CURRENT_DATE + 89, interval '1 day')::date LOOP
        INSERT INTO inventory (room_type_id, date, total_units, available_units)
        SELECT id, d, total_units, total_units FROM room_types WHERE status = 'active';
    END LOOP;

    RAISE NOTICE 'Seed complete. Traveler: %, Manager: %, Support: %, Admin: %', r_traveler, r_manager, r_support, r_admin;
END $$;
