import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from '../server.js';
import { createStorage } from '../lib/storage.js';
import seed from '../data/seed.json' with { type: 'json' };

const fields = new URLSearchParams(seed.input).toString();
const post = body => ({
  method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' }
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'gatefold-'));
  const file = join(root, 'history.json');
  const server = createServer(createStorage(file)).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  return { file, request: (path, options) => fetch(base + path, options) };
}

test('form, about, history and styles are served with their media types', async t => {
  const { request } = await fixture(t);
  for (const path of ['/', '/about', '/history']) {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    const html = await response.text();
    assert.ok(html.includes(seed.fullName) && html.includes(seed.studentId));
  }
  assert.match((await request('/style.css')).headers.get('content-type'), /^text\/css/);
  assert.equal((await request('/poster.svg')).status, 200);
});

test('HTML and API successes persist in newest-first order and survive reopening', async t => {
  const { request, file } = await fixture(t);
  const form = await request('/calculate', post(fields));
  assert.equal(form.status, 200);
  assert.match(await form.text(), /64,260.00 ₸/);
  const response = await request('/api/calculate?' + fields.replace('quantity=10', 'quantity=11'));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.result.total, 70686);
  const rows = await createStorage(file).list();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].createdAt, data.calculatedAt);
  assert.deepEqual(rows[1].input, seed.input);
  assert.match(rows[0].id, /^[a-f0-9-]{36}$/);
  assert.deepEqual(await (await request('/api/history?limit=1')).json(), [rows[0]]);
  assert.match(await (await request('/history')).text(), /70,686.00/);
});

test('return every validation error, keep entered values and leave history empty', async t => {
  const { request } = await fixture(t);
  const bad = 'quantity=0&buyerType=other&basePrice=&daysBefore=1.5';
  const api = await request('/api/calculate?' + bad);
  assert.equal(api.status, 400);
  const { error, details } = await api.json();
  assert.equal(error, 'ValidationError');
  assert.deepEqual(Object.keys(details).sort(), Object.keys(seed.input).sort());
  const form = await request('/calculate', post('quantity=0&basePrice=8000&buyerType=student&daysBefore=30'));
  assert.equal(form.status, 400);
  const html = await form.text();
  assert.match(html, /value="8000"/);
  assert.match(html, /value="0"/);
  assert.match(html, /value="student" required\s+checked/);
  assert.deepEqual(await (await request('/api/history')).json(), []);
});

test('reject missing, repeated and out-of-range fields and invalid history limits', async t => {
  const { request } = await fixture(t);
  for (const query of ['', fields + '&quantity=2', fields.replace('10000', '1.234'),
    fields.replace('10000', '10000001'), fields.replace('=30', '=3651'),
    fields.replace('=30', '=-1'), fields.replace('quantity=10', 'quantity=1001')]) {
    assert.equal((await request('/api/calculate?' + query)).status, 400);
  }
  for (const limit of ['', '0', '-1', '101', 'abc', '1.5', '2&limit=3']) {
    assert.equal((await request('/api/history?limit=' + limit)).status, 400);
  }
  assert.equal((await request('/api/history?limit=100')).status, 200);
});

test('10 KB is allowed, one more byte gives 413 and wrong media type gives 415', async t => {
  const { request } = await fixture(t);
  const body = (fields + '&padding=').padEnd(10240, 'a');
  assert.equal((await request('/calculate', post(body))).status, 200);
  assert.equal((await request('/calculate', post(body + 'x'))).status, 413);
  assert.equal((await request('/calculate', { method: 'POST', body: fields })).status, 415);
  assert.equal((await (await request('/api/history')).json()).length, 1);
});

test('404 and 405 use the correct representation and Allow header', async t => {
  const { request } = await fixture(t);
  const page = await request('/unknown');
  assert.equal(page.status, 404);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  const api = await request('/api/unknown');
  assert.equal(api.status, 404);
  assert.match(api.headers.get('content-type'), /^application\/json/);
  for (const [path, allow] of [['/api/history', 'GET, DELETE'], ['/', 'GET'], ['/calculate', 'POST']]) {
    const response = await request(path, { method: 'PUT' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), allow);
  }
});

test('parallel requests, default limit, last ten, CSV and DELETE', async t => {
  const { request } = await fixture(t);
  const responses = await Promise.all(Array.from({ length: 22 }, () => request('/api/calculate?' + fields)));
  assert.ok(responses.every(r => r.status === 200));
  const rows = await (await request('/api/history?limit=100')).json();
  assert.equal(new Set(rows.map(row => row.id)).size, 22);
  assert.equal((await (await request('/api/history')).json()).length, 20);
  assert.equal((await (await request('/history')).text()).match(/<li>/g).length, 10);
  const csv = await request('/api/history.csv');
  assert.match(csv.headers.get('content-type'), /^text\/csv/);
  assert.equal(csv.headers.get('content-disposition'), 'attachment; filename="history.csv"');
  assert.equal((await csv.text()).trim().split('\n').length, 23);
  const deleted = await request('/api/history', { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');
  assert.deepEqual(await (await request('/api/history')).json(), []);
});

test('corrupt history returns a generic 500, preserves data and recovers after repair', async t => {
  const { file, request } = await fixture(t);
  const log = t.mock.method(console, 'error', () => {});
  for (const broken of ['{', '{}', '[{}]']) {
    await writeFile(file, broken);
    const response = await request('/api/calculate?' + fields);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Internal server error' });
    assert.equal(await readFile(file, 'utf8'), broken);
  }
  assert.equal(log.mock.callCount(), 3);
  await writeFile(file, '[]');
  assert.equal((await request('/api/history')).status, 200);
});
