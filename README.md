# Gatefold · Event Ticketing

**Web Technologies 2 (Back End) · Assignment 1 · Variant 5**  
Nurzhan Bakirov · Student ID 241276

Gatefold calculates ticket prices in Kazakhstani tenge. It shows which discounts apply, adds a service fee and keeps a local history of successful calculations. The form and JSON API use the same calculator.

Repository [nbrzhan/wt2-5-bakirov](https://github.com/nbrzhan/wt2-5-bakirov) · Assignment tag `a1-final`

## Run locally

Use Node.js 24 LTS and npm. From the directory containing `package.json`, run the following commands.

```sh
npm install
npm test
npm start
```

Open [the calculator](http://127.0.0.1:3000/). Stop it with Ctrl+C. For automatic restarts during development, use `npm run dev`. There are no third-party dependencies. The tests use temporary directories and local ports, leaving the app's history unchanged.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Local HTTP port on 127.0.0.1 |

For example, run `PORT=3100 npm start` on macOS or Linux. To use a file, copy `.env.example` to `.env` and run `node --env-file=.env server.js`. No credentials are needed.

## Pricing

| Required field | Accepted value | Effect |
| --- | --- | --- |
| `basePrice` | 0–10,000,000 KZT, up to two decimal places | Starting price of one ticket |
| `quantity` | 1–1,000 whole tickets | 10% off for 10 or more |
| `buyerType` | `regular`, `student`, `senior` | 0%, 20% or 30% off, respectively |
| `daysBefore` | 0–3,650 whole days | 15% off for 30 or more days |

The upper bounds are application limits. The variant specifies the discount thresholds. The seed in [data/seed.json](data/seed.json) supplies the initial form values and the student's details. Opening the form leaves the history unchanged.

**Worked example.** A student books ten tickets at 10,000 ₸ each, 30 days early. One ticket costs 10,000 × 0.80 × 0.85 × 0.90 = **6,120 ₸**. The subtotal is 61,200 ₸. The 5% service fee is 3,060 ₸, so the total is **64,260 ₸**. The API keeps unrounded numbers. HTML and CSV display currency to two decimal places.

## Endpoints

| Method | Path | Successful response | Input or errors |
| --- | --- | --- | --- |
| GET | `/` | 200 HTML calculator | Pre-filled example |
| GET | `/style.css` | 200 CSS | Styles |
| GET | `/poster.svg` | 200 SVG | Original ticket artwork |
| POST | `/calculate` | 200 HTML breakdown | Four URL-encoded fields. 400 preserves values, 413 over 10,240 bytes, 415 for unsupported media |
| GET | `/api/calculate` | 200 JSON with input, result and calculatedAt | Four query fields. 400 lists all invalid fields |
| GET | `/api/history` | 200 JSON array, newest first | Optional `limit` from 1 to 100, default 20. Invalid limits return 400 |
| DELETE | `/api/history` | 204 empty response | Clears all local calculations |
| GET | `/api/history.csv` | 200 CSV attachment | Exports all calculations, newest first |
| GET | `/history` | 200 HTML | Last ten calculations |
| GET | `/about` | 200 HTML | Student, variant and pricing rules |

Unknown paths return 404. Unsupported methods return 405 with an `Allow` header. Paths beginning with `/api/` return JSON errors. Other paths return HTML errors.

## Try it

Import [the Postman collection](docs/Gatefold.postman_collection.json) and send **Student group**. The collection checks the total and includes an invalid form for the defense. The examples below also work from a terminal.

```sh
curl 'http://127.0.0.1:3000/api/calculate?basePrice=10000&quantity=10&buyerType=student&daysBefore=30'
curl -i -d 'basePrice=10000&quantity=0&buyerType=student&daysBefore=30' http://127.0.0.1:3000/calculate
curl 'http://127.0.0.1:3000/api/history?limit=10'
```

Both calculation routes append a record on success, including repeated GET requests as required by A1. A missing `data/history.json` starts as an empty array. If it contains invalid JSON or malformed records, the server logs the cause and returns a generic 500 on history access. Stop the server, preserve a copy of the damaged file and restore a valid backup before restarting.

## Decisions

The pure calculator accepts validated input, so the same tests cover both HTTP entry points. Each discount applies to the remaining price because the variant gives separate reductions without a stacking formula. A shared set of limits keeps HTML controls and server validation in sync. A promise queue serializes reads, appends and clears within a single process, and a temporary file protects the previous version during writes. A route map keeps the 404 and 405 checks in one place.

## Screenshots

| Form | Result |
| --- | --- |
| ![Ticket form prefilled for a student group](docs/screenshots/form.jpg) | ![Three discounts and a total of 64,260 tenge](docs/screenshots/result.jpg) |
| **HTTP 400 with the original values** | **GET /api/calculate in the browser** |
| ![Quantity zero rejected](docs/screenshots/error.jpg) | ![JSON response showing the breakdown](docs/screenshots/api.jpg) |

### Postman · GET /api/calculate

The student group request returned HTTP 200 with a price of 6,120 ₸ per ticket, a service fee of 3,060 ₸ and a total of 64,260 ₸. Open the screenshot to inspect the full response.

[![Postman showing all four inputs, three discounts and the final total](docs/screenshots/postman.jpg)](docs/screenshots/postman.jpg)

[Mobile layout at 360 px](docs/screenshots/mobile.jpg) · [AI disclosure](AI_USAGE.md) · [Defense notes](docs/DEFENSE.md)
