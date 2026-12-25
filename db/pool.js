import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env');
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 5000
});
pool.on('error', error => console.error('Idle database connection', error.message));

export async function transaction(db, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
