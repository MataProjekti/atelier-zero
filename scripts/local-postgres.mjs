/**
 * ATELIER ZERO — local PostgreSQL helper (no Docker required).
 * Starts an embedded PostgreSQL 18 cluster on 127.0.0.1:5432 and creates the
 * `atelier_zero` database. Data persists in ./.data/pg between runs.
 *
 * Usage: npm run local:db
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve('.data', 'pg');
const database = 'atelier_zero';
const port = Number(process.env.LOCAL_PG_PORT || 55433);
mkdirSync(path.dirname(dataDir), { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (message) => console.log(`[postgres] ${message}`),
  onError: (message) => console.error(`[postgres] ${message instanceof Error ? message.message : message}`),
});

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`\n[postgres] ${signal} received — stopping cluster…`);
  try {
    await pg.stop();
  } catch (error) {
    console.error('[postgres] stop failed:', error instanceof Error ? error.message : error);
  }
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  const firstRun = !existsSync(path.join(dataDir, 'PG_VERSION'));
  if (firstRun) {
    console.log('[postgres] Initialising cluster in .data/pg …');
    await pg.initialise();
  }
  await pg.start();
  if (firstRun) {
    await pg.createDatabase(database);
    console.log(`[postgres] Created database "${database}".`);
  } else {
    try {
      await pg.createDatabase(database);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/already exists/i.test(message)) console.warn(`[postgres] createDatabase: ${message}`);
    }
  }
  console.log(`[postgres] Ready: postgresql://postgres:postgres@127.0.0.1:${port}/${database}`);
  console.log('[postgres] Keep this process running while developing. Press Ctrl+C to stop.');
  await new Promise(() => undefined);
} catch (error) {
  console.error('[postgres] Failed to start embedded PostgreSQL:', error);
  process.exit(1);
}
