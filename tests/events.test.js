import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import request from 'supertest';
import { createApp } from '../app.js';
import { createStorage } from '../lib/storage.js';
import { createRepository } from '../models/events.repository.js';
import { validate } from '../middlewares/validate.js';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'gatefold-events-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const file = join(root, 'events.json');
  await copyFile(new URL('../data/events.json', import.meta.url), file);
  const open = () => request(createApp(createStorage(join(root, 'history.json')), createRepository(file)));
  return { client: open(), open, file };
}

const event = {
  title: 'Steppe Sessions', category: 'Music', city: 'Astana', venue: 'Open Stage',
  startsAt: '2099-06-02T19:30', price: '1999.50', capacity: '120'
};
const submit = (client, path, values) => client.post(path).type('form').send(values);

test('the schema factory collects string, enum, date, number and integer errors', () => {
  const check = validate({
    name: {type: 'string', required: true}, size: {type: 'integer', min: 1},
    cost: {type: 'number', max: 5}, date: {type: 'date'}, type: {type: 'enum', values: ['A']}
  });
  let error;
  check({ body: { size: '1.2', cost: '9', date: '2099-02-29', type: 'B' } }, {}, e => { error = e; });
  assert.equal(error.status, 400);
  assert.deepEqual(Object.keys(error.details), ['name', 'size', 'cost', 'date', 'type']);
});

test('API search combines category and city, with numeric sorting and pages', async t => {
  const { client } = await fixture(t);
  const { body } = await client.get('/api/events?q=ALMATY&category=Music&sort=price&order=desc&limit=2').expect(200);
  assert.deepEqual(body.map(e => e.price), [18500, 9500]);
  const response = await client.get('/api/events?q=bAkIrOv').expect(200);
  assert.equal(response.body[0].category, 'Workshop');
  const all = await client.get('/api/events').expect(200);
  assert.ok(all.body.length >= 8);
  const item = await client.get('/api/events/' + body[0].id).expect(200);
  assert.deepEqual(item.body, body[0]);
});

test('rejects invalid or repeated query values in both formats', async t => {
  const { client } = await fixture(t);
  for (const query of ['sort=constructor', 'sort=', 'order=up', 'category=Other', 'limit=101', 'page=0', 'q=a&q=b']) {
    await client.get('/events?' + query).expect(400).expect('Content-Type', /html/);
    const res = await client.get('/api/events?' + query).expect(400);
    assert.equal(res.body.error, 'ValidationError');
  }
});

test('pagination preserves the search and selected sort and category', async t => {
  const { client } = await fixture(t);
  const { text } = await client.get('/events?q=Almaty&category=Music&limit=1&sort=price&order=desc&page=2').expect(200);
  assert.match(text, /value="Almaty"/);
  assert.match(text, /selected>Music/);
  const links = [...text.matchAll(/href="(\/events\?[^"]+)"/g)].map(m => new URLSearchParams(m[1].slice(8).replaceAll('&amp;', '&')));
  assert.deepEqual(links.map(link => link.get('page')), ['1', '3']);
  for (const link of links) assert.deepEqual(['q','category','sort','order','limit'].map(k => link.get(k)),
    ['Almaty','Music','price','desc','1']);
});

test('create, read, edit and delete persist across app instances with 303 redirects', async t => {
  const { client, open } = await fixture(t);
  await client.get('/events/new').expect(200);
  const created = await submit(client, '/events', event).expect(303);
  const path = created.headers.location.split('?')[0];
  assert.match(path, /^\/events\/[a-f0-9-]{36}$/);
  await client.get(created.headers.location).expect(200, /Event created/);
  const saved = (await open().get('/api' + path).expect(200)).body;
  assert.equal(saved.price, 1999.5);
  assert.equal(saved.capacity, 120);
  await client.get(path + '/edit').expect(200, /value="Steppe Sessions"/);
  await submit(client, path, { ...event, capacity: '0' }).expect(400);
  const updated = await submit(client, path, { ...event, title: 'New sessions' }).expect(303);
  await client.get(updated.headers.location).expect(200, /Event updated/);
  const after = (await open().get('/api' + path)).body;
  assert.equal(after.createdAt, saved.createdAt);
  assert.equal(after.title, 'New sessions');
  assert.ok(after.updatedAt > saved.updatedAt);
  await client.post(path + '/delete').expect(303).expect('Location', '/events?msg=deleted');
  await open().get(path).expect(404);
});

test('XSS payload stays text in the list, detail and edit form', async t => {
  const { client } = await fixture(t);
  const title = '<script>alert(1)</script>';
  const saved = await submit(client, '/events', { ...event, title }).expect(303);
  const path = saved.headers.location.split('?')[0];
  for (const url of [path, path + '/edit', '/events?q=alert']) {
    const { text } = await client.get(url).expect(200);
    assert.ok(!text.includes(title));
    assert.ok(text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  }
});

test('failed submission keeps values, reports all errors and does not write', async t => {
  const { client, file } = await fixture(t);
  const before = await readFile(file, 'utf8');
  const { text } = await submit(client, '/events', { ...event, price: '-1', capacity: '0', startsAt: '2000-01-01T10:00' }).expect(400);
  assert.match(text, /Steppe Sessions/);
  assert.equal(text.match(/class="invalid"/g).length, 3);
  assert.equal(await readFile(file, 'utf8'), before);
});

test('concurrent bookings at one instant cannot bypass the venue rule', async t => {
  const { client } = await fixture(t);
  const results = await Promise.all([submit(client, '/events', event), submit(client, '/events', {
    ...event, venue: 'OPEN   stage', startsAt: '2099-06-02T14:30:00Z'
  })]);
  assert.deepEqual(results.map(r => r.status).sort(), [303,409]);
  assert.match(results.find(r => r.status === 409).text, /already has an event/);
});

test('every event ID route loads the event before acting', async t => {
  const { client } = await fixture(t);
  for (const path of ['/api/events/missing', '/api/missing']) {
    const { body } = await client.get(path).expect(404);
    assert.equal(body.error, 'NotFound');
    assert.ok(body.message);
  }
  await client.get('/events/missing/edit').expect(404);
  await client.post('/events/missing').expect(404);
  await client.post('/events/missing/delete').expect(404);
});

test('malformed event data yields a generic response and a logged stack', async t => {
  const { client, file } = await fixture(t);
  const log = t.mock.method(console, 'error', () => {});
  await writeFile(file, 'private invalid content');
  const res = await client.get('/api/events').expect(500);
  assert.deepEqual(res.body, { error: 'Internal server error' });
  assert.match(log.mock.calls[0].arguments[0], /SyntaxError/);
});

test('calculator HTML and API share discounts and reject invalid inputs', async t => {
  const { client } = await fixture(t);
  const query = '?basePrice=10000&quantity=10&buyerType=student&daysBefore=30';
  await client.get('/calculator').expect(200);
  await client.get('/calculator' + query).expect(200, /64,260.00/);
  assert.equal((await client.get('/api/calculate' + query)).body.result.total, 64260);
  await client.get('/calculator?quantity=0').expect(400);
  await client.get('/api/calculate?quantity=0').expect(400);
});

test('pricing an event prefills its name and price without recording a quote', async t => {
  const { client } = await fixture(t);
  const [show] = (await client.get('/api/events?category=Music')).body;
  const page = await client.get('/calculator?event=' + show.id).expect(200);
  assert.ok(page.text.includes(show.title));
  assert.ok(page.text.includes('value="' + show.price + '"'));
  await client.get('/api/history').expect(200, []);
  await client.get('/calculator?event=missing').expect(404);
});
