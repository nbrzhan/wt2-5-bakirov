import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { calculate } from './lib/calculator.js';
import { validate, parseLimit } from './lib/validate.js';
import { createStorage } from './lib/storage.js';
import { send, sendJson, sendHtml, readBody, parseQuery, toCsv } from './lib/http-utils.js';
import { form, resultPage, historyPage, aboutPage, errorPage } from './lib/views.js';

const publicDir = new URL('./public/', import.meta.url);

export function createServer(storage = createStorage()) {
  async function handleCalculation(res, raw, api) {
    const { ok, values, errors } = validate(raw);
    if (!ok) {
      if (api) return sendJson(res, 400, { error: 'ValidationError', details: errors });
      return sendHtml(res, 400, form(raw, errors));
    }
    const result = calculate(values);
    const { createdAt } = await storage.append(values, result);
    if (api) return sendJson(res, 200, { input: values, result, calculatedAt: createdAt });
    sendHtml(res, 200, resultPage(values, result));
  }

  async function postForm(req, res) {
    const body = await readBody(req);
    const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (type !== 'application/x-www-form-urlencoded') {
      return sendHtml(res, 415, errorPage(415, 'Use a URL-encoded form.'));
    }
    const raw = parseQuery(new URLSearchParams(body));
    return handleCalculation(res, raw, false);
  }

  async function getHistory(req, res, query) {
    const limit = parseLimit(query.limit);
    if (limit === null) {
      return sendJson(res, 400, {
        error: 'ValidationError', details: { limit: 'Use an integer from 1 to 100.' }
      });
    }
    sendJson(res, 200, await storage.list(limit));
  }

  const routes = new Map([
    ['GET /', (req, res) => sendHtml(res, 200, form())],
    ['GET /style.css', async (req, res) =>
      send(res, 200, 'text/css', await readFile(new URL('style.css', publicDir)))],
    ['GET /poster.svg', async (req, res) =>
      send(res, 200, 'image/svg+xml', await readFile(new URL('poster.svg', publicDir)))],
    ['POST /calculate', postForm],
    ['GET /api/calculate', (req, res, query) => handleCalculation(res, query, true)],
    ['GET /api/history', getHistory],
    ['DELETE /api/history', async (req, res) => {
      await storage.clear();
      res.writeHead(204).end();
    }],
    ['GET /api/history.csv', async (req, res) => {
      const csv = toCsv(await storage.list());
      res.setHeader('Content-Disposition', 'attachment; filename="history.csv"');
      send(res, 200, 'text/csv', csv);
    }],
    ['GET /history', async (req, res) => sendHtml(res, 200, historyPage(await storage.list(10)))],
    ['GET /about', (req, res) => sendHtml(res, 200, aboutPage())]
  ]);

  return http.createServer(async (req, res) => {
    const started = performance.now();
    let path = '/';
    res.on('finish', () => {
      const ms = (performance.now() - started).toFixed(1);
      console.log(new Date().toISOString(), req.method, path, res.statusCode, ms + 'ms');
    });
    res.setHeader('Cache-Control', 'no-store');
    function fail(status, message) {
      if (path.startsWith('/api/')) return sendJson(res, status, { error: message });
      sendHtml(res, status, errorPage(status, message));
    }

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return fail(400, 'Invalid URL');
    }
    path = url.pathname;
    const handler = routes.get(req.method + ' ' + path);
    if (!handler) {
      const allowed = [...routes.keys()].filter(key => key.endsWith(' ' + path))
        .map(key => key.split(' ')[0]);
      if (!allowed.length) return fail(404, 'Page not found');
      res.setHeader('Allow', allowed.join(', '));
      return fail(405, 'Method not allowed');
    }

    try {
      await handler(req, res, parseQuery(url.searchParams));
    } catch (error) {
      if (error.status === 413) {
        res.setHeader('Connection', 'close');
        return fail(413, error.message);
      }
      console.error(error);
      fail(500, 'Internal server error');
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3000);
  const storage = createStorage();
  await storage.list(1).catch(error => console.error(error));
  const server = createServer(storage);
  server.listen(port, '127.0.0.1', () => {
    console.log('Gatefold is running at http://127.0.0.1:' + server.address().port);
  });
}
