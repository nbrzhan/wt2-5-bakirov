# Gatefold defense guide

## Walk through one failed submission

Run `npm start` and open /events/new. Use this command in a second terminal to send a zero capacity directly to the server. The browser normally blocks it with min=1.

```sh
curl -i http://localhost:3000/events \
  -d 'title=Demo&category=Music&startsAt=2099-06-01T19:00&city=Almaty&venue=Studio&price=5000&capacity=0'
```

1. The URL-encoded parser builds req.body. The JSON parser and static middleware pass this request on.
2. The logger registers a finish callback. The app sets the navigation path and cache policy. The pages router has no matching POST.
3. The /events router matches POST /. The submission middleware sets res.locals.eventForm. There is no ID to load for creation.
4. validate(eventSchema) checks every field. Capacity parses as an integer but fails its minimum. The validator calls next(err) with status 400 and a capacity message.
5. Express skips save, the remaining normal handlers and the 404 middleware. The service and repository receive no write.
6. errorHandler sets 400 and renders events/form with the original values and field messages. The logger prints method, URL, status and elapsed milliseconds after the response finishes.

Change capacity to 120. The controller calls the service, which checks availability inside the repository queue. The first successful request returns 303. A repeat at the same city, venue and instant returns 409. Clean up the demo through the event details page.

## Ten short answers

1. **Middleware** receives req, res and next. Calling next() continues the normal chain. Calling next(err) selects error handlers. A request hangs if a handler neither responds nor passes control onward.
2. **Errors** use four parameters so Express recognises the handler. It comes last because Express searches forward. Rejected async handlers in Express 5 also reach it.
3. **MVC** separates event storage, EJS rendering and HTTP decisions. The service owns booking rules so neither view nor controller has to know how events are stored.
4. **Inputs** come from req.params.id for a path segment, req.query.category for a list filter and req.body.capacity for a submitted field.
5. **Responses** use send for a body, json for serialised data, render for an EJS page and redirect for a new location.
6. **Post/Redirect/Get** uses a 303 after writing. The browser follows with GET. Reloading repeats the read.
7. **Escaping** with `<%= %>` treats user titles as text. Raw `<%- %>` can turn input into markup and allow XSS. Only trusted partials use raw output.
8. **Routers** group related handlers. Mounting at /events lets the module declare relative paths and reuse validation.
9. **Startup** belongs in server.js. Importing app.js lets Supertest supply a temporary listener and a test repository.
10. **Static files** include the SVGs, CSS and confirmation script. The event list is dynamic because each request selects records and renders EJS.

## Live changes to practise

- Add an optional organiser field in eventSchema, display it in show.ejs and test that it persists. The form iterates over the schema.
- Add city to querySchema and list(), then add a labelled input. The page URL helper already carries validated query fields.
- Add request IDs before the parsers with crypto.randomUUID(), set X-Request-Id and include the ID in the logger.
- Show the 409 path by submitting the same venue with different case. The service throws VenueConflict and the error middleware maps it to the form.
