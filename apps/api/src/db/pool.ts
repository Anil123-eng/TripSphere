import { Pool, type PoolClient } from 'pg';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_MAX ?? 20),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });
    pool.on('error', (err) => {
      console.error('Unexpected postgres pool error', err);
    });
  }
  return pool;
}

export function closePool(): Promise<void> {
  if (pool) {
    return pool.end().then(() => {
      pool = null;
    });
  }
  return Promise.resolve();
}

export type { PoolClient };
