import { MissingEvent } from '../services/events.service.js';

export async function loadItem(req, res, next) {
  req.item = await req.app.locals.events.find(req.params.id);
  if (!req.item) throw new MissingEvent('Event not found.');
  next();
}
