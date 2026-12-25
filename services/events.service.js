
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
  limit: { type: 'integer', min: 1, max: 50 }
};

export class MissingEvent extends Error {}
export class VenueConflict extends Error {}

export function createEventService(repository) {
  return {
    list: query => repository.list(query),
    find: id => repository.find(id),
    detail: id => repository.detail(id),
    save: (values, id) => repository.save(values, id),
    remove: id => repository.remove(id)
  };
}
