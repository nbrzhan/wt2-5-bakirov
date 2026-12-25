import { pool, transaction } from '../db/pool.js';
import { resolveVenue } from './venues.repository.js';
import { MissingEvent, VenueConflict } from '../services/events.service.js';

const fields = `e.id, e.title, e.category, e.price::float8 AS price, e.capacity, e.sold,
  e.capacity - e.sold AS available, e.venue_id AS "venueId", v.city, v.name AS venue,
  to_char(e.starts_at AT TIME ZONE 'Asia/Almaty','YYYY-MM-DD"T"HH24:MI:SS.MS') || '+05:00' AS "startsAt",
  e.created_at AS "createdAt", e.updated_at AS "updatedAt"`;
const joined = ' FROM events e JOIN venues v ON v.id = e.venue_id ';
const columns = new Map([['startsAt','e.starts_at'], ['price','e.price'], ['title','e.title'], ['capacity','e.capacity']]);

export function createRepository(db = pool) {
  async function list({ q = '', category, sort = 'startsAt', order = 'asc', page = 1, limit = 6 }) {
    const column = columns.get(sort) ?? 'e.starts_at';
    const direction = order === 'desc' ? 'DESC' : 'ASC';
    const term = q.trim().replace(/\s+/g,' ').replace(/[\\%_]/g, '\\$&');
    const filter = ` WHERE ($1::text IS NULL OR e.category = $1)
      AND (e.title ILIKE $2 OR v.city ILIKE $2 OR v.name ILIKE $2 OR e.category ILIKE $2)`;
    const args = [category ?? null, '%' + term + '%'];
    const { rows } = await db.query(`SELECT ` + fields + ', count(*) OVER()::int AS total' +
      joined + filter + ' ORDER BY ' + column + ' ' + direction + ', e.id LIMIT $3 OFFSET $4',
      [...args, limit, (page - 1) * limit]);
    let total = rows[0]?.total ?? 0;
    if (!rows.length && page > 1) {
      total = (await db.query('SELECT count(*)::int AS n' + joined + filter, args)).rows[0].n;
    }
    return { rows: rows.map(({ total, ...event }) => event), total };
  }

  async function find(id, client = db) {
    return (await client.query('SELECT ' + fields + joined + ' WHERE e.id=$1', [id])).rows[0];
  }

  async function detail(id) {
    const { rows } = await db.query('SELECT ' + fields + `,
      COALESCE(jsonb_agg(jsonb_build_object(
        'id', t.id, 'seat', t.seat, 'buyerEmail', t.buyer_email,
        'pricePaid', t.price_paid, 'createdAt', t.created_at
      ) ORDER BY t.seat) FILTER (WHERE t.id IS NOT NULL), '[]'::jsonb) AS tickets
      FROM events e JOIN venues v ON v.id=e.venue_id
      LEFT JOIN tickets t ON t.event_id=e.id
      WHERE e.id=$1 GROUP BY e.id, v.id`, [id]);
    if (!rows.length) throw new MissingEvent('Event not found.');
    return rows[0];
  }

  async function save(values, id) {
    try {
      return await transaction(db, async client => {
        const { title, category, city, venue, startsAt, price, capacity } = values;
        const args = [await resolveVenue(client, city, venue), title, category, startsAt, price, capacity];
        const result = id
          ? await client.query(`UPDATE events SET venue_id=$1, title=$2, category=$3,
              starts_at=$4, price=$5, capacity=$6, updated_at=now() WHERE id=$7 RETURNING id`, [...args, id])
          : await client.query(`INSERT INTO events(venue_id,title,category,starts_at,price,capacity)
              VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, args);
        if (!result.rowCount) throw new MissingEvent('Event not found.');
        return find(result.rows[0].id, client);
      });
    } catch (error) {
      if (error.constraint !== 'venue_slot') throw error;
      console.error(error.code, error.message);
      throw new VenueConflict('This venue already has an event at that time. Choose a different venue or time.');
    }
  }

  async function remove(id) {
    if (!(await db.query('DELETE FROM events WHERE id=$1', [id])).rowCount) {
      throw new MissingEvent('Event not found.');
    }
  }
  return { list, find, detail, save, remove };
}
