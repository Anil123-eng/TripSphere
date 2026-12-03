import { readFileSync } from 'fs';
import { join } from 'path';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

// Force the test database before any app module loads the pool
const defaultDbUrl = 'postgresql://tripsphere:tripsphere_dev_password@localhost:5434/tripsphere';
process.env.DATABASE_URL = process.env.PG_TEST_DATABASE ?? process.env.DATABASE_URL ?? defaultDbUrl;
process.env.DATABASE_URL = process.env.DATABASE_URL.replace(
  /\/tripsphere($|\?)/,
  '/tripsphere_test$1'
);

const ADMIN_URL = process.env.DATABASE_URL!.replace(/\/tripsphere_test($|\?)/, '/postgres$1');

export const testPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

let adminPool: Pool | null = null;

export async function getAdminPool(): Promise<Pool> {
  if (!adminPool) {
    adminPool = new Pool({ connectionString: ADMIN_URL, max: 2 });
  }
  return adminPool;
}

export async function setupTestDatabase() {
  const admin = await getAdminPool();
  const client = await admin.connect();
  try {
    // Idempotent test database creation
    try {
      await client.query('CREATE DATABASE tripsphere_test');
    } catch (err: any) {
      if (err?.code !== '42P04' && err?.code !== '23505') throw err; // duplicate_database / unique_violation
    }
  } finally {
    client.release();
  }

  const testClient = await testPool.connect();
  try {
    const exists = await testClient.query(
      "SELECT to_regclass('public.users') IS NOT NULL AS exists"
    );
    if (!exists.rows[0].exists) {
      const sql = readFileSync(join(__dirname, '..', '..', '..', 'infra', 'postgres', 'migrations', '001_initial.sql'), 'utf8');
      await testClient.query(sql);
    }
  } finally {
    testClient.release();
  }
}

const TRUNCATE_ORDER = [
  'notifications', 'outbox', 'idempotency_keys', 'refunds', 'payments', 'guests',
  'reservation_inventory_lines', 'reservations', 'hold_inventory_lines', 'inventory_holds',
  'inventory', 'seasonal_rates', 'rate_plans', 'cancellation_policies', 'room_types',
  'properties', 'user_profiles', 'users',
];

export async function truncateTables() {
  const client = await testPool.connect();
  try {
    await client.query('BEGIN');
    for (const table of TRUNCATE_ORDER) {
      await client.query(`DELETE FROM "${table}"`);
    }
    await client.query('COMMIT');
  } catch (err: unknown) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function seedBaseData(travelerEmail = 'traveler@example.com') {
  const passwordHash = await bcrypt.hash('password', 12);
  const client = await testPool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`INSERT INTO roles (name, description) VALUES ('traveler','t'),('property_manager','pm'),('booking_support_agent','bsa'),('platform_administrator','admin') ON CONFLICT (name) DO NOTHING`);
    const t = await client.query(
      `INSERT INTO users (email, password_hash, role_id) VALUES ($1,$2,(SELECT id FROM roles WHERE name='traveler'))
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role_id = EXCLUDED.role_id
       RETURNING id, email`,
      [travelerEmail, passwordHash]
    ).then((r: any) => r.rows[0]);
    const m = await client.query(
      `INSERT INTO users (email, password_hash, role_id) VALUES ($1,$2,(SELECT id FROM roles WHERE name='property_manager'))
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role_id = EXCLUDED.role_id
       RETURNING id`,
      ['manager@example.com', passwordHash]
    ).then((r: any) => r.rows[0]);
    const p = await client.query(
      `INSERT INTO properties (manager_id, name, slug, city, country) VALUES ($1,'Seaside Resort','seaside-resort','Malibu','United States')
       ON CONFLICT (slug) DO UPDATE SET manager_id = EXCLUDED.manager_id
       RETURNING id`,
      [m.id]
    ).then((r: any) => r.rows[0]);
    let rt = await client.query(
      `INSERT INTO room_types (property_id, name, capacity, total_units, amenities)
       SELECT $1,'Deluxe Ocean View',2,2,'[]'
       WHERE NOT EXISTS (SELECT 1 FROM room_types WHERE property_id = $1 AND name = 'Deluxe Ocean View')
       RETURNING id, total_units`,
      [p.id]
    ).then((r: any) => r.rows[0]);
    if (!rt) {
      const existing = await client.query(`SELECT id, total_units FROM room_types WHERE property_id = $1 AND name = 'Deluxe Ocean View'`, [p.id]);
      rt = existing.rows[0];
    }
    let cp = await client.query(
      `INSERT INTO cancellation_policies (name, rules)
       SELECT 'Flexible','{"free_until_days_before": 1, "percent_fee": 0}'
       WHERE NOT EXISTS (SELECT 1 FROM cancellation_policies WHERE name = 'Flexible')
       RETURNING id`
    ).then((r: any) => r.rows[0]);
    if (!cp) {
      const existing = await client.query(`SELECT id FROM cancellation_policies WHERE name = 'Flexible'`);
      cp = existing.rows[0];
    }
    const rp = await client.query(
      `INSERT INTO rate_plans (room_type_id, name, base_price, currency, cancellation_policy_id)
       SELECT $1,'Standard',250.00,'USD',$2
       WHERE NOT EXISTS (SELECT 1 FROM rate_plans WHERE room_type_id = $1 AND name = 'Standard')
       RETURNING id`,
      [rt.id, cp.id]
    ).then((r: any) => r.rows[0]);
    for (let i = 0; i < 60; i++) {
      const d = new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
      await client.query(
        `INSERT INTO inventory (room_type_id, date, total_units, available_units)
         SELECT $1::uuid, $2::date, 2, 2
         WHERE NOT EXISTS (SELECT 1 FROM inventory WHERE room_type_id = $1::uuid AND date = $2::date)`,
        [rt.id, d]
      );
    }
    await client.query('COMMIT');
    return { traveler: t, manager: m, property: p, roomType: rt, ratePlan: rp };
  } catch (err: unknown) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function seedOtherTraveler(email: string) {
  const passwordHash = await bcrypt.hash('password', 12);
  const client = await testPool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO users (email, password_hash, role_id) VALUES ($1,$2,(SELECT id FROM roles WHERE name='traveler'))
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [email, passwordHash]
    );
    await client.query('COMMIT');
  } catch (err: unknown) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
