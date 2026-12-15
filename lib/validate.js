export const buyers = ['regular', 'student', 'senior'];
export const limits = {
  basePrice: { label: 'Base price', min: 0, max: 10000000, step: 0.01 },
  quantity: { label: 'Quantity', min: 1, max: 1000, step: 1 },
  daysBefore: { label: 'Days before the event', min: 0, max: 3650, step: 1 }
};

export function validate(raw) {
  const values = {};
  const errors = {};
  for (const [field, rule] of Object.entries(limits)) {
    const value = raw[field];
    const integer = rule.step === 1;
    const format = integer ? /^\d+$/ : /^(?:\d+|\d*\.\d{1,2})$/;
    if (value === undefined || value === '') {
      errors[field] = rule.label + ' is required.';
    } else if (typeof value !== 'string' || !format.test(value)) {
      errors[field] = integer ? 'Enter a whole number.' : 'Enter a price with up to two decimal places.';
    } else if (Number(value) < rule.min || Number(value) > rule.max) {
      errors[field] = 'Enter a value from ' + rule.min + ' to ' + rule.max + '.';
    } else {
      values[field] = Number(value);
    }
  }
  if (buyers.includes(raw.buyerType)) values.buyerType = raw.buyerType;
  else errors.buyerType = 'Choose regular, student or senior.';
  return { ok: Object.keys(errors).length === 0, values, errors };
}

export function parseLimit(value) {
  if (value === undefined) return 20;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= 100 ? n : null;
}
