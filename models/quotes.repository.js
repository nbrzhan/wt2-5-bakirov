import { pool } from '../db/pool.js';

const receipt = row => ({ ...row, createdAt: row.createdAt.toISOString() });

export function createQuotes(db = pool) {
  return {
    async append(input, result) {
      return receipt((await db.query(`INSERT INTO quotes(input,result) VALUES($1,$2)
        RETURNING id, input, result, created_at AS "createdAt"`, [input, result])).rows[0]);
    },
    async list(limit) {
      return (await db.query(`SELECT id,input,result,created_at AS "createdAt" FROM quotes
        ORDER BY created_at DESC,id DESC LIMIT $1`, [limit ?? null])).rows.map(receipt);
    },
    async clear() { await db.query('DELETE FROM quotes'); }
  };
}
