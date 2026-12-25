import { createOutlook } from './services/open-meteo.client.js';
import express from 'express';
import pages from './routes/pages.routes.js';
import events from './routes/events.routes.js';
import api from './routes/api.routes.js';
import calculator from './routes/calculator.routes.js';
import { logger } from './middlewares/logger.js';
import { notFound } from './middlewares/not-found.js';
import { errorHandler } from './middlewares/error-handler.js';
import { createEventService } from './services/events.service.js';
import { createRepository } from './models/events.repository.js';
import { createQuotes } from './models/quotes.repository.js';
import { createTickets } from './models/tickets.repository.js';
import { revenue } from './models/reports.repository.js';
import student from './data/seed.json' with { type: 'json' };

export function createApp(history = createQuotes(), repository = createRepository(), options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', import.meta.dirname + '/views');
  Object.assign(app.locals, {
    outlook: options.outlook ?? createOutlook(options.db),
    student, history, tickets: createTickets(options.db), revenue: range => revenue(range, options.db),
    events: createEventService(repository),
    money: n => n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₸',
    date: iso => new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Asia/Almaty', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    })
  });
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(import.meta.dirname + '/public', { index: false }));
  app.use(logger);
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.locals.path = req.path;
    next();
  });
  app.use('/', pages);
  app.use('/events', events);
  app.use('/api', api);
  app.use('/', calculator);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
