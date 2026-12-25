import { badInput, calendarDay } from '../middlewares/api-input.js';
import { pool } from '../db/pool.js';

const ttl = 10 * 60 * 1000;
const localDate = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Almaty'}).format(new Date());
const failure = (status, message) => Object.assign(new Error(message), { status });
const invalid = () => failure(502, 'Invalid response from the external service.');

async function getJSON(url, request) {
  try {
    const response = await request(url, { signal: AbortSignal.timeout(5000) });
    if (response.status === 404 || response.status === 204) throw failure(404, 'No external data found.');
    if (!response.ok) throw invalid();
    return await response.json();
  } catch (error) {
    if (error.status === 404) throw error;
    if (['TimeoutError','AbortError'].includes(error.name)) throw failure(504, 'External service timed out.');
    throw failure(502, 'External service could not return usable data.');
  }
}

export function createOutlook(db = pool, request = fetch, config = process.env) {
  const memory = new Map();
  const { GEOCODING_URL, FORECAST_URL, HOLIDAYS_URL } = config;

  async function load(city, date, today) {
    const geoURL = new URL(GEOCODING_URL);
    geoURL.search = new URLSearchParams({ name: city, count: 1, language: 'en', countryCode: 'KZ' });
    const geo = await getJSON(geoURL, request);
    if (!geo || typeof geo !== 'object' || Array.isArray(geo) ||
        (geo.results !== undefined && !Array.isArray(geo.results))) throw invalid();
    const place = geo.results?.[0];
    if (!place) throw failure(404, 'No matching city in Kazakhstan.');
    const { latitude, longitude, name } = place;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || typeof name !== 'string') throw invalid();
    const holidayURL = new URL(HOLIDAYS_URL.replace(/\/$/, '') + '/' + date.slice(0,4) + '/KZ');
    const forecastURL = new URL(FORECAST_URL);
    forecastURL.search = new URLSearchParams({
      latitude, longitude, timezone: 'Asia/Almaty', forecast_days: 16,
      daily: 'temperature_2m_max,temperature_2m_min'
    });
    const delta = (Date.parse(date) - Date.parse(today)) / 86400000;
    const inRange = delta >= 0 && delta < 16;
    const [holidays, weather] = await Promise.all([
      getJSON(holidayURL, request), inRange ? getJSON(forecastURL, request) : null
    ]);
    if (!Array.isArray(holidays) || holidays.some(h => typeof h?.date !== 'string' || typeof h.name !== 'string')) throw invalid();
    const holiday = holidays.find(h => h.date === date)?.name ?? null;
    let minC = null, maxC = null;
    if (inRange) {
      const daily = weather?.daily;
      if (!Array.isArray(daily?.time)) throw invalid();
      const index = daily.time.indexOf(date);
      if (index < 0) throw failure(404, 'Forecast date not found.');
      const high = daily.temperature_2m_max?.[index], low = daily.temperature_2m_min?.[index];
      if (![high, low].every(Number.isFinite)) throw invalid();
      minC = Math.round(low);
      maxC = Math.round(high);
    }
    return { city: name, date, minC, maxC, forecastAvailable: inRange, holiday, isHoliday: Boolean(holiday) };
  }

  async function lookup(query, date = localDate()) {
    if (typeof query !== 'string' || !/^[\p{L}][\p{L} .'-]{1,79}$/u.test(query.trim())) {
      throw badInput('Enter a Kazakhstan city name.');
    }
    calendarDay(date);
    const city = query.trim().replace(/\s+/g, ' ');
    const today = localDate();
    const key = JSON.stringify([GEOCODING_URL, FORECAST_URL, HOLIDAYS_URL, city.toLowerCase(), date, today]);
    const hit = memory.get(key);
    if (hit?.expires > Date.now()) return { source: 'MEMORY', payload: hit.payload };
    const { rows } = await db.query(`SELECT payload, fetched_at FROM api_cache
      WHERE key=$1 AND fetched_at > now() - interval '10 minutes'`, [key]);
    const payload = rows[0]?.payload ?? await load(city, date, today);
    if (!rows.length) {
      await db.query(`INSERT INTO api_cache(key,payload) VALUES($1,$2)
        ON CONFLICT(key) DO UPDATE SET payload=excluded.payload, fetched_at=now()`, [key, payload]);
    }
    const expires = (rows[0]?.fetched_at.getTime() ?? Date.now()) + ttl;
    if (memory.size >= 500) memory.delete(memory.keys().next().value);
    memory.set(key, { payload, expires });
    return { source: rows.length ? 'POSTGRES' : 'MISS', payload };
  }
  return { lookup };
}
