import { eventSchema, MissingEvent, VenueConflict } from '../services/events.service.js';

export function databaseError(err, method) {
  switch (err.code) {
    case '23505': return [409, err.constraint === 'event_seat' ? 'This seat is already sold.' : 'Duplicate record.'];
    case '23503': return method === 'DELETE' ? [409, 'Related records prevent deletion.'] : [400, 'Unknown reference.'];
    case '23514': return [400, 'Values violate a data constraint. Check capacity and prices.'];
    case '22P02': return [400, 'Invalid identifier or value.'];
    case '23502': case '22003': case '22007': case '22008': case '22021': return [400, 'Invalid field value.'];
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const api = /^\/api(?:\/|$)/i.test(req.path);
  const db = databaseError(err, req.path.endsWith('/delete') ? 'DELETE' : req.method);
  if (db) console.error(err.code, err.message);
  const status = db?.[0] ?? (err instanceof MissingEvent ? 404 : err instanceof VenueConflict ? 409 :
    [400,404,405,409,413,415,502,504].includes(err.status) ? err.status : 500);
  const message = db?.[1] ?? (status === 500 ? 'Internal server error' :
    err.type === 'entity.parse.failed' ? 'Invalid JSON body.' : err.message);
  res.locals.path = req.path;
  res.status(status);
  if (status === 500) {
    console.error(err.stack);
    if (api) return res.json({ error: message });
  }
  const error = {400:'ValidationError',404:'NotFound',409:'Conflict',502:'BadGateway',504:'GatewayTimeout'}[status] ?? 'RequestError';
  if (api) return res.json({ error, message, details: db ? undefined : err.details });
  if (res.locals.eventForm && (status === 400 || status === 409)) {
    return res.render('events/form', {
      title: req.item ? 'Edit event' : 'New event', event: req.item,
      fields: eventSchema, values: req.body ?? {}, errors: err.details ?? { [db ? 'capacity' : 'venue']: message }
    });
  }
  res.render('error', { title: message, status, details: err.details ?? {} });
}
