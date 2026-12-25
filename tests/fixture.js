import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import request from 'supertest';
import { createApp } from '../app.js';
import { createQuotes } from '../models/quotes.repository.js';
import { createRepository } from '../models/events.repository.js';
import { pool } from '../db/pool.js';
import { after } from 'node:test';

after(() => pool.end());

export async function fixture(t) {
  // Generated identifier, never derived from external input.
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  await pool.query('CREATE SCHEMA ' + schema);
  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL,
    options: '-c search_path=' + schema + ',public' });
  t.after(async () => {
    await db.end();
    await pool.query('DROP SCHEMA ' + schema + ' CASCADE');
  });
  for (const file of ['schema','seed']) {
    await db.query(await readFile(new URL('../db/' + file + '.sql', import.meta.url), 'utf8'));
  }
  const build = () => createApp(createQuotes(db), createRepository(db), { db });
  const open = () => request(build());
  return { db, build, open, client: open() };
}
