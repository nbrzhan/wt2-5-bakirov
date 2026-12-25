import { MissingEvent } from '../services/events.service.js';

export async function loadItem(req, res, next) {
  if (!res.locals.api && !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(req.params.id)) {
    throw new MissingEvent('Event not found.');
  }
  req.item = await req.app.locals.events.find(req.params.id);
  if (!req.item) throw new MissingEvent('Event not found.');
  next();
}
