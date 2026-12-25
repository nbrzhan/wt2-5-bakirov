import { pool } from '../db/pool.js';

export const revenueSQL = `SELECT e.id, e.title, v.city, count(t.id)::int AS "ticketsSold",
       coalesce(sum(t.price_paid),0)::float8 AS revenue
FROM events e
JOIN venues v ON v.id = e.venue_id
LEFT JOIN tickets t ON t.event_id = e.id
WHERE ($1::date IS NULL OR e.starts_at >= ($1::date::timestamp AT TIME ZONE 'Asia/Almaty'))
  AND ($2::date IS NULL OR e.starts_at < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Almaty'))
GROUP BY e.id, v.city
ORDER BY revenue DESC, e.id`;

export async function revenue({ from, to }, db = pool) {
  return (await db.query(revenueSQL, [from ?? null, to ?? null])).rows;
}
