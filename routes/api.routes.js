import { Router } from 'express';
import * as events from '../controllers/events.controller.js';
import * as calculator from '../controllers/calculator.controller.js';
import { querySchema } from '../services/events.service.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use((req, res, next) => { res.locals.api = true; next(); });
router.get('/events', validate(querySchema, 'query'), events.list);
router.get('/events/:id', loadItem, events.show);
router.get('/calculate', calculator.quote);
router.get('/history', calculator.history);
router.delete('/history', calculator.clear);
router.get('/history.csv', calculator.csv);
export default router;
