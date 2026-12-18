import { eventSchema, MissingEvent, VenueConflict } from '../services/events.service.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err instanceof MissingEvent ? 404 : err instanceof VenueConflict ? 409 :
    (err.status >= 400 && err.status < 500 ? err.status : 500);
  const api = /^\/api(?:\/|$)/i.test(req.path);
  const message = status === 500 ? 'Internal server error' :
    err.type === 'entity.parse.failed' ? 'Invalid JSON body.' : err.message;
  res.locals.path = req.path;
  res.status(status);
  if (status === 500) {
    console.error(err.stack);
    if (api) return res.json({ error: message });
  }
  const error = { 400: 'ValidationError', 404: 'NotFound', 409: 'Conflict' }[status] ?? 'RequestError';
  if (api) return res.json({ error, message, details: err.details });
  if (res.locals.eventForm && (status === 400 || status === 409)) {
    return res.render('events/form', {
      title: req.item ? 'Edit event' : 'New event', event: req.item,
      fields: eventSchema, values: req.body ?? {}, errors: err.details ?? { venue: message }
    });
  }
  res.render('error', { title: message, status, details: err.details ?? {} });
}
