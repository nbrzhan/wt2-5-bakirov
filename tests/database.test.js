import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.js';
import { databaseError } from '../middlewares/error-handler.js';
import { createOutlook } from '../services/open-meteo.client.js';

const base = '/api/events';
const sample = { title:'City recital', category:'Music', city:'Almaty', venue:'Small Hall',
  startsAt:'2099-05-01T15:00', price:1500, capacity:2 };
const ticket = { seat:'b-1', buyerEmail:'guest@example.org', pricePaid:1200 };

test('CRUD, paging, empty left join, duplicate and HTTP mapping', async t => {
  const { client } = await fixture(t);
  const created = await client.post(base).send(sample).expect(201);
  const path = base + '/' + created.body.id;
  assert.equal(created.headers.location, path);
  assert.deepEqual((await client.get(path)).body.tickets, []);
  await client.post(base).send(sample).expect(409);
  await client.put(path).send({ title:'A' }).expect(400);
  await client.put(path).send({ ...sample, price:0 }).expect(200);
  await client.get(base+'?limit=51').expect(400);
  const page = await client.get(base+'?page=99&limit=1').expect(200);
  assert.deepEqual(page.body, {data:[],meta:{page:99,limit:1,total:13}});
  await client.delete(path).expect(204);
  await client.delete(path).expect(404);
  assert.equal(databaseError({code:'23503'}, 'POST')[0], 400);
  assert.equal(databaseError({code:'23514'}, 'PUT')[0], 400);
});

test('second write fails: duplicate seat rolls back sales counter and new buyer', async t => {
  const { client, db } = await fixture(t);
  const path = (await client.post(base).send(sample)).headers.location;
  await client.post(path+'/tickets').send(ticket).expect(201);
  const failure = await client.post(path+'/tickets').send({...ticket,seat:'B-1',buyerEmail:'other@example.org'}).expect(409);
  assert.equal(failure.body.message, 'This seat is already sold.');
  const {body} = await client.get(path).expect(200);
  assert.deepEqual([body.sold, body.available, body.tickets.length], [1,1,1]);
  assert.equal((await db.query('SELECT id FROM buyers WHERE email=$1',['other@example.org'])).rowCount,0);
  await client.delete(path).expect(409);
  await client.get(path+'/tickets').expect(200);
  await client.get('/api/reports/revenue?from=2099-05-01&to=2099-05-01')
    .expect(200,[{id:body.id,title:sample.title,city:sample.city,ticketsSold:1,revenue:1200}]);
  await client.get('/api/reports/revenue?to=2026-02-30').expect(400);
  await client.get('/revenue').expect(200,/City recital/);
});

test('two concurrent claims for the final seat produce exactly one ticket',async t=>{
  const {client} = await fixture(t);
  const path = (await client.post(base).send({...sample,capacity:1})).headers.location;
  const results = await Promise.all(['A1','A2'].map(seat=>client.post(path+'/tickets').send({...ticket,seat})));
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  assert.equal((await client.get(path)).body.available,0);
});

test('external validation, timeout, bad JSON and upstream failures are never cached',async t=>{
  const {db} = await fixture(t);
  let calls = 0;
  const cases = [
    [() => new Response('{}'),404], [() => new Response('x'),502],
    [() => new Response('down',{status:503}),502],
    [() => {throw new DOMException('timeout','TimeoutError');},504]
  ];
  for (const [reply,status] of cases) {
    const api = createOutlook(db,async()=>{calls++;return reply();});
    await assert.rejects(api.lookup('1'), {status:400});
    await assert.rejects(api.lookup('Almaty'), {status});
  }
  assert.equal(calls,4);
  assert.equal((await db.query('SELECT * FROM api_cache')).rowCount,0);
});

test('holiday and weather are projected once, then served from memory and from PostgreSQL',async t=>{
  const {db}=await fixture(t);
  let calls=0;
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Almaty'}).format(new Date());
  const fetcher=async url=>{
    calls++;
    if(url.searchParams.has('name'))return Response.json({results:[{name:'Almaty',latitude:43,longitude:77}]});
    if(url.searchParams.has('daily'))return Response.json({daily:{time:[date],temperature_2m_max:[9.8],temperature_2m_min:[1.2]}});
    return Response.json([{date,name:'Test holiday'}]);
  };
  const api=createOutlook(db,fetcher);
  const result=await api.lookup('Almaty');
  assert.deepEqual(result.payload,{date,city:'Almaty',minC:1,maxC:10,holiday:'Test holiday',isHoliday:true,forecastAvailable:true});
  assert.equal((await api.lookup('ALMATY')).source,'MEMORY');
  assert.equal((await createOutlook(db,fetcher).lookup('Almaty')).source,'POSTGRES');
  assert.equal(calls,3);
});
