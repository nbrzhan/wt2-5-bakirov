import { randomUUID } from 'node:crypto';

export const categories = ['Music', 'Sport', 'Theatre', 'Workshop', 'Conference'];
export const sorts = { startsAt: 'Date', price: 'Price', title: 'Title', capacity: 'Capacity' };
export const eventSchema = {
  title: { label: 'Title', type: 'string', required: true, min: 2, max: 120 },
  category: { label: 'Category', type: 'enum', required: true, values: categories },
  startsAt: { label: 'Start time (UTC+5)', type: 'date', required: true, future: true },
  city: { label: 'City', type: 'string', required: true, min: 2, max: 80 },
  venue: { label: 'Venue', type: 'string', required: true, min: 2, max: 120 },
  price: { label: 'Ticket price (₸)', type: 'number', required: true, min: 0, max: 10000000, step: 0.01 },
  capacity: { label: 'Capacity', type: 'integer', required: true, min: 1, max: 1000000 }
};

export const querySchema = {
  q: { type: 'string', max: 120 },
  category: { type: 'enum', values: categories },
  sort: { type: 'enum', values: Object.keys(sorts) },
  order: { type: 'enum', values: ['asc', 'desc'] },
  page: { type: 'integer', min: 1, max: 1000000 },
  limit: { type: 'integer', min: 1, max: 100 }
};

export class MissingEvent extends Error {}
export class VenueConflict extends Error {}

const normalize = text => text.trim().replace(/\s+/g, ' ').toLowerCase();

export function createEventService(repository) {
  async function list({ q = '', category, sort = 'startsAt', order = 'asc', page = 1, limit }) {
    const term = normalize(q);
    const matches = (await repository.all()).filter(event =>
      (!category || event.category === category) &&
      [event.title, event.city, event.venue, event.category].some(s => normalize(s).includes(term))
    );
    matches.sort((a, b) => {
      const difference = sort === 'startsAt' ? Date.parse(a.startsAt) - Date.parse(b.startsAt)
        : typeof a[sort] === 'number' ? a[sort] - b[sort] : a.title.localeCompare(b.title, 'en');
      return order === 'desc' ? -difference : difference;
    });
    const offset = limit ? (page - 1) * limit : 0;
    return { rows: limit ? matches.slice(offset, offset + limit) : matches, total: matches.length };
  }

  function save(values, id) {
    return repository.change(events => {
      const index = events.findIndex(event => event.id === id);
      if (id && index < 0) throw new MissingEvent('Event not found.');
      const taken = events.some(event => event.id !== id &&
        normalize(event.city) === normalize(values.city) &&
        normalize(event.venue) === normalize(values.venue) &&
        Date.parse(event.startsAt) === Date.parse(values.startsAt));
      if (taken) throw new VenueConflict('This venue already has an event at that time. Choose a different venue or time.');
      const now = new Date().toISOString();
      const event = { ...values, id: id ?? randomUUID(), createdAt: events[index]?.createdAt ?? now, updatedAt: now };
      if (id) events[index] = event;
      else events.push(event);
      return event;
    });
  }

  function remove(id) {
    return repository.change(events => {
      const index = events.findIndex(event => event.id === id);
      if (index < 0) throw new MissingEvent('Event not found.');
      events.splice(index, 1);
    });
  }

  return { list, save, remove, find: async id => (await repository.all()).find(event => event.id === id) };
}
