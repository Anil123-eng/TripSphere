-- TripSphere demo catalogue seed (non-destructive, safe to re-run)
--
-- Unlike seed.sql this script:
--   * never deletes or truncates anything;
--   * never creates accounts with well-known passwords;
--   * is idempotent (every insert is guarded), so it can run against a live
--     database without wiping real data.
--
-- It loads the 9 demo properties referenced by 003_seed_images.sql together
-- with their room types, standard rate plans, cover images and 90 days of
-- inventory, so the hotels list and property pages render with real content.
--
-- Usage:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f infra/postgres/seed-demo.sql
--
-- Requires the schema from 001_initial.sql and 002_property_images.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- A manager owns the demo properties (properties.manager_id is NOT NULL).
-- The account gets a random password so it cannot be logged into until you
-- deliberately set one:
--   UPDATE users SET password_hash = crypt('choose-a-real-password', gen_salt('bf'))
--   WHERE email = 'demo-manager@tripsphere.local';
INSERT INTO users (email, password_hash, role_id)
SELECT 'demo-manager@tripsphere.local',
       crypt(encode(gen_random_bytes(24), 'base64'), gen_salt('bf')),
       r.id
FROM roles r
WHERE r.name = 'property_manager'
ON CONFLICT (email) DO NOTHING;

-- Cancellation policies used by the rate plans below.
INSERT INTO cancellation_policies (name, description, rules)
SELECT v.name, v.description, v.rules::jsonb
FROM (VALUES
    ('Flexible', 'Free cancellation until 1 day before check-in.',
     '{"free_until_days_before": 1, "percent_fee": 0}'),
    ('Strict',   'Free cancellation until 7 days before check-in; 50% fee after.',
     '{"free_until_days_before": 7, "percent_fee": 50}')
) AS v(name, description, rules)
WHERE NOT EXISTS (SELECT 1 FROM cancellation_policies cp WHERE cp.name = v.name);

-- Demo properties. Existing rows (same slug) are left untouched, including
-- their status, so deliberately deactivated listings stay deactivated.
INSERT INTO properties (manager_id, name, slug, description, address, city, country, country_code, latitude, longitude)
SELECT u.id, v.name, v.slug, v.description, v.address, v.city, v.country, v.country_code, v.lat, v.lon
FROM (VALUES
    ('Seaside Resort',      'seaside-resort',    'Oceanfront resort with a private beach and sunset terrace.',       '1 Ocean Drive',      'Malibu',        'United States',  'US',  34.0259, -118.7798),
    ('City Center Hotel',   'city-center-hotel', 'Business hotel in the heart of the city, steps from the metro.',   '50 Main Street',     'New York',      'United States',  'US',  40.7128,  -74.0060),
    ('Grand Plaza',         'grand-plaza',       'Historic landmark hotel overlooking the bay and the old town.',    '400 Plaza Avenue',   'San Francisco', 'United States',  'US',  37.7749, -122.4194),
    ('Mountain View Lodge', 'mountain-view',     'Timber lodge with ski-in access and mountain-view balconies.',     '12 Summit Road',     'Aspen',         'United States',  'US',  39.1911, -106.8175),
    ('Family Fun Resort',   'family-fun',        'Kid-friendly resort with water park, kids club and family suites.', '800 Palm Parkway',  'Orlando',       'United States',  'US',  28.5383,  -81.3792),
    ('Budget Stay Inn',     'budget-stay',       'Clean, no-frills rooms in the middle of the music district.',      '210 Congress Ave',   'Austin',        'United States',  'US',  30.2672,  -97.7431),
    ('Royal Palace',        'royal-palace',      'Restored palace hotel with courtyards, fountains and butler service.', 'Palace Road',   'Jaipur',        'India',          'IN',  26.9124,   75.7873),
    ('Coastal Retreat',     'coastal-retreat',   'Boutique beachfront hideaway shaded by coconut palms.',            'Beach Road',        'Goa',           'India',          'IN',  15.2993,   74.1240),
    ('Urban Nest',          'urban-nest',        'Compact design hotel a short walk from the river and theatres.',   '18 Riverside Walk', 'London',        'United Kingdom', 'GB',  51.5074,   -0.1278)
) AS v(name, slug, description, address, city, country, country_code, lat, lon)
CROSS JOIN users u
WHERE u.email = 'demo-manager@tripsphere.local'
ON CONFLICT (slug) DO NOTHING;

-- Room types. room_types has no unique key on (property_id, name), so guard
-- with NOT EXISTS to keep the script re-runnable.
INSERT INTO room_types (property_id, name, description, capacity, base_occupancy, max_occupancy, total_units, amenities)
SELECT p.id, v.room_name, v.description, v.capacity, v.base_occupancy, v.max_occupancy, v.total_units, v.amenities::jsonb
FROM (VALUES
    ('seaside-resort',      'Deluxe Ocean View', 'King room with ocean view balcony.',                          2, 2, 2, 10, '["wifi","ocean view","king bed","balcony"]'),
    ('seaside-resort',      'Seaside Suite',     'Two-room suite with living area and ocean view.',             4, 2, 4,  4, '["wifi","ocean view","king bed","living area","minibar"]'),
    ('seaside-resort',      'Garden Room',       'Queen room opening onto the tropical garden.',                2, 2, 3,  8, '["wifi","queen bed","garden view"]'),
    ('city-center-hotel',   'Deluxe King',       'Quiet king room on a high floor with city view.',             2, 2, 2, 15, '["wifi","king bed","city view","work desk"]'),
    ('city-center-hotel',   'Executive Suite',   'Corner suite with meeting table and lounge access.',          3, 2, 3,  5, '["wifi","king bed","lounge access","work desk"]'),
    ('grand-plaza',         'Grand Queen',       'Classic queen room with bay view and marble bathroom.',       2, 2, 3, 20, '["wifi","queen bed","bay view","minibar"]'),
    ('grand-plaza',         'Plaza Suite',       'One-bedroom suite with separate sitting room.',               4, 2, 4,  6, '["wifi","king bed","sitting room","bay view"]'),
    ('mountain-view',       'Alpine King',       'King room with fireplace and mountain-view balcony.',         2, 2, 3, 12, '["wifi","king bed","fireplace","mountain view"]'),
    ('mountain-view',       'Chalet Suite',      'Two-bedroom chalet suite with private sauna.',                5, 4, 6,  4, '["wifi","sauna","kitchen","mountain view"]'),
    ('family-fun',          'Family Room',       'Room with two queen beds and a sofa bed for the kids.',       4, 4, 5, 25, '["wifi","two queen beds","sofa bed","kids club"]'),
    ('family-fun',          'Bunk Suite',        'Suite with a separate bunk room and kitchenette.',            5, 4, 6, 10, '["wifi","bunk beds","kitchenette","water park access"]'),
    ('budget-stay',         'Standard Double',   'Simple double room with private bathroom.',                   2, 2, 2, 30, '["wifi","double bed","private bathroom"]'),
    ('budget-stay',         'Twin Room',         'Two single beds, ideal for friends travelling together.',     2, 2, 2, 20, '["wifi","two single beds","private bathroom"]'),
    ('royal-palace',        'Heritage Room',     'Palace room with carved arches and courtyard view.',          2, 2, 3, 14, '["wifi","king bed","courtyard view","butler service"]'),
    ('royal-palace',        'Maharaja Suite',    'Grand suite with private courtyard and plunge pool.',         4, 2, 4,  3, '["wifi","plunge pool","private courtyard","butler service"]'),
    ('coastal-retreat',     'Beach Cottage',     'Detached cottage a few steps from the sand.',                 3, 2, 4,  8, '["wifi","beach access","veranda","minibar"]'),
    ('coastal-retreat',     'Palm Suite',        'Suite surrounded by palms with an outdoor shower.',           3, 2, 3,  4, '["wifi","outdoor shower","garden view","minibar"]'),
    ('urban-nest',          'Compact Double',    'Cleverly designed double room with rain shower.',             2, 2, 2, 18, '["wifi","double bed","rain shower"]'),
    ('urban-nest',          'Loft Studio',       'Top-floor studio with skyline views and kitchenette.',        2, 2, 3,  6, '["wifi","kitchenette","skyline view","work desk"]')
) AS v(slug, room_name, description, capacity, base_occupancy, max_occupancy, total_units, amenities)
JOIN properties p ON p.slug = v.slug
WHERE NOT EXISTS (
    SELECT 1 FROM room_types rt WHERE rt.property_id = p.id AND rt.name = v.room_name
);

-- One "Standard" rate plan per demo room type.
INSERT INTO rate_plans (room_type_id, name, base_price, currency, cancellation_policy_id)
SELECT rt.id, 'Standard', v.price, 'USD',
       (SELECT cp.id FROM cancellation_policies cp WHERE cp.name = v.policy ORDER BY cp.created_at LIMIT 1)
FROM (VALUES
    ('seaside-resort',    'Deluxe Ocean View', 250.00, 'Flexible'),
    ('seaside-resort',    'Seaside Suite',     450.00, 'Strict'),
    ('seaside-resort',    'Garden Room',       180.00, 'Flexible'),
    ('city-center-hotel', 'Deluxe King',       220.00, 'Flexible'),
    ('city-center-hotel', 'Executive Suite',   390.00, 'Strict'),
    ('grand-plaza',       'Grand Queen',       210.00, 'Flexible'),
    ('grand-plaza',       'Plaza Suite',       480.00, 'Strict'),
    ('mountain-view',     'Alpine King',       190.00, 'Flexible'),
    ('mountain-view',     'Chalet Suite',      340.00, 'Strict'),
    ('family-fun',        'Family Room',       160.00, 'Flexible'),
    ('family-fun',        'Bunk Suite',        210.00, 'Flexible'),
    ('budget-stay',       'Standard Double',    85.00, 'Flexible'),
    ('budget-stay',       'Twin Room',          95.00, 'Flexible'),
    ('royal-palace',      'Heritage Room',     140.00, 'Flexible'),
    ('royal-palace',      'Maharaja Suite',    320.00, 'Strict'),
    ('coastal-retreat',   'Beach Cottage',     170.00, 'Flexible'),
    ('coastal-retreat',   'Palm Suite',        260.00, 'Strict'),
    ('urban-nest',        'Compact Double',    120.00, 'Flexible'),
    ('urban-nest',        'Loft Studio',       185.00, 'Strict')
) AS v(slug, room_name, price, policy)
JOIN properties p ON p.slug = v.slug
JOIN room_types rt ON rt.property_id = p.id AND rt.name = v.room_name
WHERE NOT EXISTS (
    SELECT 1 FROM rate_plans rp WHERE rp.room_type_id = rt.id AND rp.name = 'Standard'
);

-- Cover image per property (same URLs as 003_seed_images.sql). Skips a
-- property that already has a cover so the two scripts do not conflict.
INSERT INTO property_images (property_id, image_url, alt_text, is_cover, display_order)
SELECT p.id, v.url, v.alt, true, 0
FROM (VALUES
    ('seaside-resort',    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop', 'Seaside Resort cover'),
    ('city-center-hotel', 'https://images.unsplash.com/photo-1455587734955-081b22074882?w=800&auto=format&fit=crop', 'City Center Hotel cover'),
    ('grand-plaza',       'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop',    'Grand Plaza cover'),
    ('mountain-view',     'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=800&auto=format&fit=crop', 'Mountain View Lodge cover'),
    ('family-fun',        'https://images.unsplash.com/photo-1596436889106-be35e843f974?w=800&auto=format&fit=crop', 'Family Fun Resort cover'),
    ('budget-stay',       'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&auto=format&fit=crop',    'Budget Stay Inn cover'),
    ('royal-palace',      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop',    'Royal Palace cover'),
    ('coastal-retreat',   'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop', 'Coastal Retreat cover'),
    ('urban-nest',        'https://images.unsplash.com/photo-1455587734955-081b22074882?w=800&auto=format&fit=crop', 'Urban Nest cover')
) AS v(slug, url, alt)
JOIN properties p ON p.slug = v.slug
WHERE NOT EXISTS (
    SELECT 1 FROM property_images pi WHERE pi.property_id = p.id AND (pi.image_url = v.url OR pi.is_cover)
);

-- 90 days of inventory for every active room type. The unique key on
-- (room_type_id, date) makes this a no-op for dates that already exist.
INSERT INTO inventory (room_type_id, date, total_units, available_units)
SELECT rt.id, d::date, rt.total_units, rt.total_units
FROM room_types rt
CROSS JOIN generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '89 days', INTERVAL '1 day') AS d
WHERE rt.status = 'active'
ON CONFLICT (room_type_id, date) DO NOTHING;

DO $$
DECLARE
    active_properties INTEGER;
BEGIN
    SELECT count(*) INTO active_properties FROM properties WHERE status = 'active';
    RAISE NOTICE 'Demo catalogue ready: % active properties.', active_properties;
END $$;
