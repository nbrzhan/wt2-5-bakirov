export function badInput(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export function jsonObject(req, res, next) {
  if (!req.is('application/json') || !req.body || Array.isArray(req.body)) throw badInput('Send a JSON object.');
  next();
}

export function ticketBody(req, res, next) {
  const { buyerEmail, buyer_email, seat, pricePaid, price_paid } = req.body;
  req.body = { buyerEmail: buyerEmail ?? buyer_email, seat, pricePaid: pricePaid ?? price_paid };
  next();
}

export const ticketSchema = {
  buyerEmail: { type: 'string', label: 'Buyer email', min: 5, max: 254, required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  seat: { type: 'string', label: 'Seat', required: true, min: 1, max: 20, pattern: /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/ },
  pricePaid: { type: 'number', label: 'Amount paid', min: 0, max: 10000000, step: 0.01 }
};

export function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || value.startsWith('0000') ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) {
    throw badInput('Use a calendar date in YYYY-MM-DD format.');
  }
  return value;
}
