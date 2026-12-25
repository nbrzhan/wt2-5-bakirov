import { calculate } from '../lib/calculator.js';
import { buyers, limits, parseLimit, validate } from '../lib/validate.js';
import { toCsv } from '../lib/csv.js';
import seed from '../data/seed.json' with { type: 'json' };

function form(res, values, errors = {}, eventTitle = '') {
  return res.render('calculator', { title: 'Ticket calculator', buyers, limits, values, errors, eventTitle });
}

export async function calculator(req, res) {
  if (req.query.event !== undefined) {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(req.query.event)) {
      throw Object.assign(new Error('Event not found.'), { status: 404 });
    }
    const event = await req.app.locals.events.find(req.query.event);
    if (!event) throw Object.assign(new Error('Event not found.'), { status: 404 });
    const daysBefore = Math.floor((Date.parse(event.startsAt) - Date.now()) / 86400000);
    return form(res, {
      basePrice: event.price, quantity: 1, buyerType: 'regular',
      daysBefore: Math.max(0, daysBefore)
    }, {}, event.title);
  }
  if (req.query.receipt) {
    const rows = await req.app.locals.history.list();
    const receipt = rows.find(row => row.id === req.query.receipt);
    if (!receipt) throw Object.assign(new Error('Quote not found.'), { status: 404 });
    return res.render('receipt', { title: 'Ticket quote', ...receipt });
  }
  if (Object.keys(req.query).length) return quote(req, res);
  return form(res, seed.input);
}

export async function quote(req, res) {
  if (req.method === 'POST' && !req.is('application/x-www-form-urlencoded')) {
    throw Object.assign(new Error('Use a URL-encoded form.'), { status: 415 });
  }
  const raw = req.method === 'POST' ? req.body ?? {} : req.query;
  const { ok, values, errors } = validate(raw);
  if (!ok) {
    if (res.locals.api) throw Object.assign(new Error('Invalid calculator input.'), { status: 400, details: errors });
    return form(res.status(400), raw, errors);
  }
  const result = calculate(values);
  const receipt = await req.app.locals.history.append(values, result);
  if (res.locals.api) return res.json({ input: values, result, calculatedAt: receipt.createdAt });
  if (req.method === 'POST') return res.redirect(303, '/calculator?receipt=' + receipt.id);
  res.render('receipt', { title: 'Ticket quote', ...receipt });
}

export async function history(req, res) {
  const limit = parseLimit(req.query.limit);
  if (limit === null) throw Object.assign(new Error('Invalid limit.'), {
    status: 400, details: { limit: 'Use an integer from 1 to 100.' }
  });
  const rows = await req.app.locals.history.list(res.locals.api ? limit : 10);
  if (res.locals.api) return res.json(rows);
  res.render('history', { title: 'Quote history', rows });
}

export async function clear(req, res) {
  await req.app.locals.history.clear();
  res.sendStatus(204);
}

export async function csv(req, res) {
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="history.csv"').send(toCsv(await req.app.locals.history.list()));
}
