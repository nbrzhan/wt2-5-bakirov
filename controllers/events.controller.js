import { eventSchema, categories, sorts } from '../services/events.service.js';

export async function list(req, res) {
  const query = { sort: 'startsAt', order: 'asc', page: 1, ...req.validated };
  query.limit ??= res.locals.api ? 10 : 6;
  const { rows, total } = await req.app.locals.events.list(query);
  if (res.locals.api) return res.json({ data: rows, meta: { page: query.page, limit: query.limit, total } });
  const pageUrl = page => '/events?' + new URLSearchParams({ ...query, page });
  res.render('events/list', { title: 'Events', rows, total, query, categories, sorts, pageUrl,
    message: req.query.msg === 'deleted' ? 'Event deleted.' : '' });
}

export function show(req, res) {
  const msg = req.query.msg;
  res.render('events/show', { title: req.item.title, event: req.item,
    message: msg === 'sold' ? 'Ticket recorded.' : msg === 'created' ? 'Event created.' : msg === 'updated' ? 'Event updated.' : '' });
}

export function form(req, res) {
  res.render('events/form', { title: req.item ? 'Edit event' : 'New event',
    event: req.item, fields: eventSchema, values: req.item ?? {}, errors: {} });
}

export async function save(req, res) {
  const event = await req.app.locals.events.save(req.validated, req.item?.id);
  res.redirect(303, '/events/' + event.id + '?msg=' + (req.item ? 'updated' : 'created'));
}

export async function remove(req, res) {
  await req.app.locals.events.remove(req.item.id);
  res.redirect(303, '/events?msg=deleted');
}
