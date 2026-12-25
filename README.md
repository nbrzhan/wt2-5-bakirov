# Gatefold · Event Ticketing

**Web Technologies 2 · Assignment 3 · Variant 5 · Nurzhan Bakirov · 241276**

Gatefold schedules events in Kazakhstan and records demo ticket sales in PostgreSQL. Organisers can see remaining seats, check the weather and holiday calendar for the event date, and compare revenue by event. The original calculator still applies the buyer, early booking and group discounts in order, then adds a 5% fee. Quotes and sales are separate. No payment is processed.

![Event page with forecast and ticket form](docs/screenshots/a3/event.png)

## Run locally

Use Node.js 24 LTS, npm and PostgreSQL 16+ with the `pg_trgm` extension available. Create an empty database you own, for example with `createdb gatefold` using a configured PostgreSQL account. The role needs permission to create tables, schemas and the trusted extension. Run the following from the repository root.

```sh
npm install
cp .env.example .env
# Edit DATABASE_URL in .env to use your own local database and credentials.
npm run db:setup
npm start
```

Open [the catalogue](http://127.0.0.1:3000/events) or [ticket revenue](http://127.0.0.1:3000/revenue). Adjust the port if you changed `PORT`. The app listens on loopback. Use only fictional buyer emails. Authentication is outside this assignment.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URI. Use a URL-encoded password. Never commit .env. |
| PORT | Main HTTP port, default 3000 |
| GEOCODING_URL | Open-Meteo city search endpoint |
| FORECAST_URL | Open-Meteo daily forecast endpoint |
| HOLIDAYS_URL | Nager.Date public holiday endpoint, without year or country |
| FAILURE_PORT | Separate negative-test process, default 3099 |

The endpoint defaults are in [.env.example](.env.example). Both providers are keyless. The server uses a single `pg.Pool` and closes it on SIGINT and SIGTERM.

### Storage and migrations

The [setup runner](db/setup.js) applies two tracked node-pg-migrate migrations. The first executes [schema.sql](db/schema.sql) and the second indexes quote history, cache time and event ticket activity. The runner then executes [seed.sql](db/seed.sql) in a transaction. A fresh database gets 12 venues, 12 shows, 6 fictional buyers and 9 tickets. Event dates start two days after setup in Almaty time. The AITU workshop identifies the student. Repeating setup leaves existing sales intact. Quotes and cached lookups are created on demand.

## Entity relationships

```mermaid
erDiagram
    VENUES ||--o{ EVENTS : hosts
    EVENTS ||--o{ TICKETS : issues
    BUYERS ||--o{ TICKETS : holds
    VENUES {
        uuid id PK
        text city
        text name
        timestamptz created_at
    }
    EVENTS {
        uuid id PK
        uuid venue_id FK
        text title
        text category
        timestamptz starts_at
        numeric price
        int capacity
        int sold
        timestamptz created_at
        timestamptz updated_at
    }
    TICKETS {
        uuid id PK
        uuid event_id FK
        text buyer_email FK
        text seat
        numeric price_paid
        timestamptz created_at
    }
    BUYERS {
        uuid id PK
        text email UK
        timestamptz created_at
    }
    QUOTES {
        uuid id PK
        jsonb input
        jsonb result
        timestamptz created_at
    }
    API_CACHE {
        text key PK
        jsonb payload
        timestamptz fetched_at
    }
```

**1:N** Each venue hosts many events. Each event has many tickets. Each ticket belongs to one event and one buyer. **M:N** Buyers can attend many events and an event can have many buyers. The tickets table resolves that relationship and records the price and seat per purchase. The additional buyers table gives the variant's `buyer_email` a unique referenced key. Independent tables support calculator history and the persistent cache.

All foreign keys use **ON DELETE RESTRICT**. Removing a venue must preserve scheduled shows. Deleting an event or a buyer with tickets would lose the sales trail. An empty event can be deleted. The unique indexes on `(venue_id, starts_at)` and `(event_id, seat)` start with their respective foreign keys. A separate index covers buyer_email. Title, category, venue and city have trigram search indexes. The database checks category, amounts, non-empty seat labels, positive capacity and `0 <= sold <= capacity`. The application checks future dates when writing a show.

## JSON API

Use `Content-Type: application/json` for writes. Each ID is a UUID. The example ID `5d105834-e00e-4872-ad38-fe598cd20f11` has three tickets in a fresh database.

| Method and path | Input and result | Failure codes |
| --- | --- | --- |
| GET /api/events | q, category, sort, order, page, limit. 200 with data and meta containing page, limit and total | 400 |
| GET /api/events/:id | 200 event with tickets in one joined query. Optional include=external | 400, 404, 502, 504 |
| POST /api/events | All event fields. 201 created row and Location | 400, 409 |
| PUT /api/events/:id | All editable fields. 200 updated row | 400, 404, 409 |
| DELETE /api/events/:id | 204 empty body | 400, 404, 409 |
| GET /api/events/:id/tickets | 200 ticket array | 400, 404 |
| POST /api/events/:id/tickets | buyerEmail, seat, optional pricePaid. 201 ticket | 400, 404, 409 |
| GET /api/reports/revenue | Optional from and to dates, inclusive. 200 array | 400 |
| GET /api/external/outlook | q is the city, date is YYYY-MM-DD (default today). 200 outlook | 400, 404, 502, 504 |

List defaults are page 1, limit 10 (maximum 50), sort startsAt and order asc. Allowed sorts are startsAt, price, title and capacity. Use asc or desc. Search is a case-insensitive substring across title, category, venue and city. The category filter accepts Music, Sport, Theatre, Workshop or Conference.

Example event for POST or PUT

```json
{"title":"City recital","category":"Music","startsAt":"2099-06-01T19:00","city":"Almaty","venue":"River Hall","price":4500,"capacity":80}
```

Example ticket for POST

```json
{"buyerEmail":"guest@example.org","seat":"B-12","pricePaid":3600}
```

Ticket prices are in KZT. Omitting pricePaid uses face value. Buyer addresses are lowercased and seat labels are uppercased. Event times without an offset use UTC+5. Prices allow up to two fractional digits. Event titles and venues are 2–120 characters, cities 2–80, capacity 1–1,000,000 and amounts 0–10,000,000.

The HTML paths /events, /events/new, /events/:id and /events/:id/edit retain A2 form submission and 303 redirects. The API list controller now wraps rows with metadata. A separate API controller handles JSON writes, nested tickets and enriched details. The repository returns A2 field names so the forms and calculator continue to work. The historical data/events.json is not consulted by the running application.

| Other endpoints | Result |
| --- | --- |
| GET /, /about, /revenue | Home, project information and sales dashboard |
| GET /calculator?event=:id, POST /calculate | Prefill a quote and submit a URL-encoded calculation |
| GET /api/calculate | Save a quote from basePrice, quantity, buyerType and daysBefore |
| GET /history, GET /api/history, GET /api/history.csv | HTML, JSON with optional limit or CSV |
| DELETE /api/history | Clear quote history and return 204 |

### Ticket transaction and error handling

[Ticket issuance](models/tickets.repository.js) checks out one connection, starts BEGIN and locks the parent event with SELECT FOR UPDATE. Closed sales or full capacity yield 409. The first write increments sold. The second statement registers the buyer if needed and inserts the ticket. A duplicate seat raises 23505 and triggers ROLLBACK, restoring both the counter and the buyer state. COMMIT makes a successful sale visible. The client is released in finally.

SQL values use placeholders. Only fixed column names from a Map and fixed ASC or DESC keywords enter the order clause. The [error handler](middlewares/error-handler.js) logs database errors server-side. Clients get safe messages. Unique violations map to 409, missing foreign keys to 400, referenced deletes to 409 and check constraints or invalid UUID syntax to 400. A well-formed missing UUID yields 404.

## Ticket revenue

The report sums the actual amount paid, excluding quotes. LEFT JOIN retains events with no sales. The range filters event dates in Asia/Almaty. Parameters $1 and $2 may both be null.

```sql
SELECT e.id, e.title, v.city, count(t.id)::int AS "ticketsSold",
       coalesce(sum(t.price_paid),0)::float8 AS revenue
FROM events e
JOIN venues v ON v.id = e.venue_id
LEFT JOIN tickets t ON t.event_id = e.id
WHERE ($1::date IS NULL OR e.starts_at >= ($1::date::timestamp AT TIME ZONE 'Asia/Almaty'))
  AND ($2::date IS NULL OR e.starts_at < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Almaty'))
GROUP BY e.id, v.city
ORDER BY revenue DESC, e.id;
```

![Gross ticket revenue and sales by event](docs/screenshots/a3/revenue.png)

## Weather and public holidays

The [server client](services/open-meteo.client.js) resolves the city through [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api), selects the event day from [Open-Meteo](https://open-meteo.com/en/docs) and checks [Nager.Date](https://date.nager.at/) for Kazakhstan. Each fetch has a five-second timeout. The browser calls Gatefold only. Invalid input is rejected before fetch. Missing locations or data return 404, upstream errors or unusable JSON return 502 and timeouts return 504.

The response contains city, date, minC, maxC, forecastAvailable, holiday and isHoliday. The server rounds Celsius values and computes the holiday flag. Outside the 16-day forecast window temperatures are null and the calendar remains available. Successful responses stay in memory and PostgreSQL for ten minutes. The X-Cache header reads MISS, MEMORY or POSTGRES. Repeat an identical call and restart the process within ten minutes to check both layers.

## Verification

1. Run `npm test` after setup. SQL tests use temporary schemas and stub external calls. The test role must be able to create schemas.
2. Leave `npm start` running. In another terminal run `npm run demo:failure`. This launches a second loopback server with an intentionally unreachable geocoder. Its separate cache key ensures the negative test reaches the failing upstream.
3. Import [the collection](postman/EventTicketing.postman_collection.json) and [the environment](postman/Gatefold-A3.postman_environment.json) into Postman. Select the environment. Adjust baseUrl and failureBaseUrl to match the running ports.
4. Run in order against a demo database with internet access. Requests 06 and 13 generate a new venue and save eventId. The first demo is deleted. The second intentionally remains with one ticket for the report. Each of the 26 requests tests both status and response shape.
5. See the [walkthrough](docs/DEFENSE.md), [mobile view](docs/screenshots/a3/mobile.png) and [AI disclosure](AI_USAGE.md).

## Decisions

The project uses node-postgres for explicit control of SQL, row locks and transactions. Keeping venue identity separate allows several shows to share a location. The detail query aggregates ticket rows in PostgreSQL so the number of queries stays constant. A persistent cache keeps repeated external calls fast after restarts. The server retains the A2 HTML interface while the new JSON API provides distinct HTTP status codes for writes.
