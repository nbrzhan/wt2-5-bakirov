export async function resolveVenue(client, city, name) {
  const clean = text => text.trim().replace(/\s+/g, ' ');
  const { rows } = await client.query(`
    INSERT INTO venues(city, name) VALUES ($1, $2)
    ON CONFLICT (lower(city), lower(name)) DO UPDATE SET name = venues.name
    RETURNING id`, [clean(city), clean(name)]);
  return rows[0].id;
}
