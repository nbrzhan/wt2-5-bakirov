import { pool, transaction } from '../db/pool.js';
import { MissingEvent } from '../services/events.service.js';

const ticketFields = `id, event_id AS "eventId", buyer_email AS "buyerEmail", seat,
  price_paid::float8 AS "pricePaid", created_at AS "createdAt"`;
export function createTickets(db = pool) {
  async function issue(id, { buyerEmail, seat, pricePaid }) {
    return transaction(db, async client => {
      const event = (await client.query(
        'SELECT capacity,sold,price,starts_at > now() AS upcoming FROM events WHERE id=$1 FOR UPDATE', [id]
      )).rows[0];
      if (!event) throw new MissingEvent('Event not found.');
      if (!event.upcoming || event.sold >= event.capacity) {
        throw Object.assign(new Error(event.upcoming ? 'Sold out.' : 'Sales closed.'), { status: 409 });
      }
      await client.query('UPDATE events SET sold=sold+1, updated_at=now() WHERE id=$1', [id]);
      // A duplicate seat must undo the counter increment, even for a first-time buyer.
      const { rows } = await client.query(`
        WITH buyer AS (
          INSERT INTO buyers(email) VALUES(lower($2)) ON CONFLICT (email) DO NOTHING
        )
        INSERT INTO tickets(event_id,buyer_email,seat,price_paid)
        VALUES ($1, lower($2), upper($3), $4) RETURNING ` + ticketFields,
        [id, buyerEmail, seat, pricePaid ?? event.price]);
      return rows[0];
    });
  }
  return { issue };
}
