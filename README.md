# Gatefold · Event Ticketing

**Web Technologies 2 (Back End) · Assignment 2 · Variant 5**
Nurzhan Bakirov · Student ID 241276
[Repository](https://github.com/nbrzhan/wt2-5-bakirov) · Branch `a2` · Tag `a2-final`

Gatefold schedules events in Kazakhstan and calculates ticket prices in tenge. Open an event to edit its schedule or choose **Price tickets** to prefill the calculator. Quotes do not reserve seats.

![Gatefold home page](docs/screenshots/a2/home.png)

## Run locally

Use Node.js 24 LTS and npm. From the project root run

```sh
npm ci
npm test
npm start
```

Open [Gatefold](http://localhost:3000/) or [the event list](http://localhost:3000/events). Use `npm run dev` for watch mode. To choose a different port run `PORT=3100 npm start`. Stop with Ctrl+C. No database or API keys are required.

The runtime dependencies are Express 5 and EJS. Supertest is a development dependency. The test suite has 17 A1 tests and 12 A2 tests. The original calculator and pricing tests are unchanged. The A1 HTTP tests import the app factory so the production listener never starts during tests. Tests write to temporary copies of the data.

## How requests work

- [app.js](app.js) configures parsers, static files, the finish logger and routers, followed by the 404 and error handlers. [server.js](server.js) only starts the listener.
- [Event routes](routes/events.routes.js) attach the reusable schema validator and ID loader. [API routes](routes/api.routes.js) use the same list and detail controllers with JSON output.
- [Controllers](controllers/events.controller.js) choose a view, JSON or a 303 redirect. [The service](services/events.service.js) handles venue conflicts, filtering and sorting. [The repository](models/events.repository.js) uses fs/promises to persist the event array in [data/events.json](data/events.json).
- EJS partials share the navigation and author information. All user text is escaped. Only partial includes use raw output.

## Events and booking conflicts

The twelve sample listings include a workshop by Nurzhan Bakirov. Each record has a generated UUID, creation time and last update time. The required fields are

| Field | Accepted values |
| --- | --- |
| title | 2–120 trimmed characters |
| category | Music, Sport, Theatre, Workshop or Conference |
| startsAt | Future date and time. Local input uses Kazakhstan time (UTC+5). Explicit ISO offsets are converted. |
| city and venue | 2–80 and 2–120 trimmed characters respectively |
| price | 0–10,000,000 ₸ with up to two decimal places |
| capacity | Integer from 1 to 1,000,000 |

**Business rule.** Two events cannot start at the same instant in the same venue and city. The comparison ignores case and repeated spaces. An edit excludes its own ID. Conflicts return 409 and keep the form values. Invalid fields return 400 with all field errors. The repository queues the entire read, check and write operation, then renames a temporary file. Run one server process per data file. The queue is local to that process.

## Pages

| Method | Path | Response |
| --- | --- | --- |
| GET | / | 200 home |
| GET | /events | 200 list or 400 for a bad query |
| GET | /events/new | 200 empty form |
| POST | /events | 303 to the created event or 400 / 409 |
| GET | /events/:id | 200 details or 404 |
| GET | /events/:id/edit | 200 populated form or 404 |
| POST | /events/:id | 303 to updated details or 400 / 404 / 409 |
| POST | /events/:id/delete | Browser confirmation, then 303 to the list or 404 |
| GET | /calculator | 200 form, optional event ID via ?event=, or quote with all four pricing fields. Invalid input returns 400, missing event or receipt returns 404. |
| POST | /calculate | 303 to saved quote, 400 validation, 413 over 10 KB, 415 wrong media type |
| GET | /history | 200 last ten quotes |
| GET | /about | 200 author and variant |

Successful event writes redirect with `?msg=created`, `updated` or `deleted`. Refreshing the destination does not resubmit the form.

## API

| Method | Path | Response |
| --- | --- | --- |
| GET | /api/events | 200 array or 400 |
| GET | /api/events/:id | 200 object or 404 with error NotFound and message |
| GET | /api/calculate | 200 input, result and calculatedAt or 400 with details |
| GET | /api/history | 200 newest first. Optional limit 1–100, default 20. Invalid limits return 400. |
| GET | /api/history.csv | 200 CSV download |
| DELETE | /api/history | 204 clears A1 quote history |

Event API access is read-only. Event changes go through the HTML forms. The A1 history and CSV routes remain available. Successful calculations append a quote to data/history.json. Unknown paths under /api return JSON. Other unknown paths render HTML. Unexpected failures log the stack on the server and return a generic 500.

### Search and pagination

[Try a filtered list](http://localhost:3000/events?q=Almaty&category=Music&sort=price&order=desc&page=1&limit=2) or [request the same JSON](http://localhost:3000/api/events?q=Almaty&category=Music&sort=price&order=desc&page=1&limit=2).

Search with `q` across title, city, venue and category without regard to case. Use `category` for an exact category. Sort by `startsAt` (default), `title`, `price` or `capacity` in `asc` (default) or `desc` order. The page starts at 1 and limit accepts 1–100. HTML shows six rows by default. JSON returns every match unless pagination is requested. Previous and Next preserve the filters.

### Ticket pricing

[Student group example](http://localhost:3000/api/calculate?basePrice=10000&quantity=10&buyerType=student&daysBefore=30)

A student buying ten tickets at 10,000 ₸ each 30 days early pays 10,000 × 0.80 × 0.85 × 0.90 = 6,120 ₸ per ticket. A 5% fee on 61,200 ₸ brings the total to **64,260 ₸**. A senior gets 30% instead of the student rate of 20%. Regular buyers have no category discount. The early rate begins at 30 days and the group rate at ten tickets. Input limits are 0–10,000,000 for basePrice, 1–1,000 for quantity and 0–3,650 for daysBefore. The buyerType values are regular, student and senior.

## Browser checks

The examples below use a temporary copy of the seed file. The invalid submission bypassed browser checks to demonstrate server validation.

| Music sorted by descending price | Three validation errors |
| --- | --- |
| ![Filtered list](docs/screenshots/a2/list.png) | ![Invalid form](docs/screenshots/a2/errors.png) |
| **Event details** | **Missing event** |
| ![Details](docs/screenshots/a2/details.png) | ![404](docs/screenshots/a2/404.png) |

The title `<script>alert(1)</script>` was submitted using the create form. Chrome displayed the literal title with no alert. Supertest checks the escaped text in the list, details and edit form.

![Escaped title](docs/screenshots/a2/escaped.png)

[Mobile view](docs/screenshots/a2/mobile.png) · [Defense walkthrough](docs/DEFENSE.md) · [Postman collection](docs/Gatefold.postman_collection.json) · [AI usage](AI_USAGE.md)
