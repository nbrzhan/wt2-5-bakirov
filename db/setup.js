import { runner } from 'node-pg-migrate';
import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';

const client = await pool.connect();
try {
  await runner({ dir: import.meta.dirname + '/migrations', dbClient: client,
    migrationsTable: 'pgmigrations', direction: 'up', count: Infinity });
  const seed = await readFile(new URL('./seed.sql', import.meta.url), 'utf8');
  await client.query(seed);
  console.log('Gatefold database ready.');
} finally {
  client.release();
  await pool.end();
}
