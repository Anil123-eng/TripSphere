// Applies infra/postgres/seed-demo.sql to the database in DATABASE_URL.
//
// This exists so the demo catalogue can be loaded without a local psql
// install (the SQL file uses no psql meta-commands):
//
//   $env:DATABASE_URL = "postgresql://user:pass@host/db?sslmode=require"
//   npm run db:seed:demo
//
// The script is non-destructive and safe to run repeatedly.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || process.argv[2];

if (!connectionString) {
  console.error('DATABASE_URL is not set. Pass it as an env var or as the first argument.');
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.join(here, '..', 'infra', 'postgres', 'seed-demo.sql');
const sql = await readFile(sqlPath, 'utf8');

const client = new pg.Client({ connectionString });
client.on('notice', (notice) => console.log(`NOTICE:  ${notice.message}`));

try {
  await client.connect();
  await client.query(sql);
  console.log('Demo catalogue seeded.');
} catch (error) {
  console.error('Seeding failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
