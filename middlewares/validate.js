// Local form times have no offset. Interpret them consistently regardless of host timezone.
function dateValue(text) {
  const match = /^(\d{4}-\d\d-\d\d)(?:T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)?)?$/.exec(text);
  if (!match) return;
  const day = new Date(match[1]);
  if (!Number.isFinite(+day) || day.toISOString().slice(0, 10) !== match[1]) return;
  const input = match[2] ? text : text + 'T00:00';
  const instant = Date.parse(input + (match[6] ? '' : '+05:00'));
  if (!Number.isFinite(instant)) return;
  return new Date(instant + 5 * 3600000).toISOString().slice(0, -1) + '+05:00';
}

function parse(value, rule) {
  if (rule.type === 'date') return dateValue(value);
  if (rule.type === 'enum') return rule.values.includes(value) ? value : undefined;
  if (rule.type === 'string') return value;
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value)) return;
  const n = Number(value);
  if (!Number.isFinite(n) || (rule.type === 'integer' && !Number.isSafeInteger(n))) return;
  if (rule.step === 0.01 && (value.split('.')[1]?.length ?? 0) > 2) return;
  return n;
}

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const raw = req[source] ?? {};
    const values = {};
    const details = {};
    for (const [key, rule] of Object.entries(schema)) {
      const input = raw[key];
      const label = rule.label ?? key;
      const value = typeof input === 'string' ? input.trim() : input;
      if (value == null || value === '') {
        if (rule.required || (source === 'query' && value === '' && !['q', 'category'].includes(key))) {
          details[key] = label + ' is required.';
        }
        continue;
      }
      const validType = typeof value === 'string' ||
        (typeof value === 'number' && ['integer', 'number'].includes(rule.type));
      const parsed = validType ? parse(String(value), rule) : undefined;
      const size = rule.type === 'string' ? parsed?.length : parsed;
      if (parsed === undefined || (rule.pattern && !rule.pattern.test(parsed))) {
        details[key] = rule.type === 'enum' ? 'Choose one of: ' + rule.values.join(', ') + '.'
          : 'Enter a valid ' + rule.type + ' for ' + label + '.';
      } else if (rule.future && Date.parse(parsed) <= Date.now()) {
        details[key] = 'Select a future date and time.';
      } else if (size < rule.min || size > rule.max) {
        const range = rule.min == null ? 'at most ' + rule.max : rule.max == null
          ? 'at least ' + rule.min : 'between ' + rule.min + ' and ' + rule.max;
        details[key] = label + ' must be ' + range + (rule.type === 'string' ? ' characters.' : '.');
      } else {
        values[key] = parsed;
      }
    }

    if (Object.keys(details).length) {
      return next(Object.assign(new Error('Please check the highlighted fields.'), {
        status: 400, name: 'ValidationError', details
      }));
    }
    req.validated = values;
    next();
  };
}
