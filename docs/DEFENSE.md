# Gatefold A3 walkthrough

Start the database and the application, then open Postman requests 01–03. The example record is Steppe Sound Festival. On a new installation it has three sales at 18,500 KZT each.

1. GET /api/events/5d105834-e00e-4872-ad38-fe598cd20f11 enters routes/api.routes.js and calls detail in controllers/api.controller.js.
2. The service delegates to detail in models/events.repository.js. The driver sends an SQL statement plus the UUID as $1. JOIN resolves the venue and LEFT JOIN retains events without sales.
3. GROUP BY e.id, v.id produces one result per show. jsonb_build_object projects ticket fields. jsonb_agg collects them in seat order. FILTER excludes a null join row and COALESCE returns an empty array for an unsold show.
4. An empty result raises MissingEvent (404). Invalid UUID syntax raises PostgreSQL 22P02 (400). The handler exposes no SQL internals.
5. In requests 13–16, inspect models/tickets.repository.js. The second ticket repeats the seat. The failing INSERT undoes the preceding UPDATE. The counter remains one and the array still contains one ticket. Request 18 demonstrates ON DELETE RESTRICT.
6. Compare requests 21 and 22 using X-Cache and response times. Request 23 enriches the show with the same day and city. For request 26, run npm run demo:failure in a second terminal.

The revenue query is in models/reports.repository.js. Change the two dates in the report URL to demonstrate parameterized filtering. The browser page /revenue shows the same aggregation without date boundaries.
