import { createApp } from './app.js';
import { closePool } from './db/pool.js';
import { logger } from './logger.js';
import { getConfig } from './config.js';

import { getPool } from './db/pool.js';
const config = getConfig();
try {
  const pool = getPool();
  const r = await pool.query(`SELECT current_database() AS db, current_schema() AS schema, current_user AS user, current_setting('search_path') AS search_path, to_regclass('public.properties') AS properties_regclass`);
  const u = new URL(process.env.DATABASE_URL || '');
  console.log('DB diagnostic:', { host: u.hostname, database: u.pathname.replace('/',''), ...r.rows[0] });
} catch (e) { console.error('DB diagnostic error', e); }
const app = createApp();

const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT, env: config.NODE_ENV }, 'Booking API listening');
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutdown signal received');
  server.close(() => {
    logger.info('HTTP server closed');
  });
  try {
    await closePool();
    logger.info('Database pool closed');
  } catch (err) {
    logger.error({ err }, 'Error closing database pool');
  }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});
process.on('unhandledRejection', (err) => {
  logger.fatal({ err }, 'Unhandled rejection');
  process.exit(1);
});
