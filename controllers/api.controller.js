import { badInput, calendarDay } from '../middlewares/api-input.js';

export async function detail(req, res) {
  const { include } = req.query;
  if (include !== undefined && include !== 'external') throw badInput('Only include=external is supported.');
  const event = await req.app.locals.events.detail(req.params.id);
  if (include) {
    const result = await req.app.locals.outlook.lookup(event.city, event.startsAt.slice(0,10));
    res.set('X-Cache', result.source);
    event.external = result.payload;
  }
  res.json(event);
}

export async function create(req, res) {
  const row = await req.app.locals.events.save(req.validated);
  res.location('/api/events/' + row.id).status(201).json(row);
}

export async function update(req, res) {
  res.json(await req.app.locals.events.save(req.validated, req.params.id));
}

export async function remove(req, res) {
  await req.app.locals.events.remove(req.params.id);
  res.status(204).end();
}

export async function tickets(req, res) {
  const event = await req.app.locals.events.detail(req.params.id);
  res.json(event.tickets);
}

export async function issue(req, res) {
  res.status(201).json(await req.app.locals.tickets.issue(req.params.id, req.validated));
}

export async function report(req, res) {
  const { from, to } = req.query;
  if (from !== undefined) calendarDay(from);
  if (to !== undefined) calendarDay(to);
  if (from && to && from > to) throw badInput('The end date must be on or after the start date.');
  res.json(await req.app.locals.revenue({from, to}));
}

export async function outlook(req, res) {
  const { q, date } = req.query;
  const result = await req.app.locals.outlook.lookup(q, date);
  res.set('X-Cache', result.source).json(result.payload);
}
