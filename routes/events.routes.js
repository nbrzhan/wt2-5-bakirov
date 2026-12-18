import { Router } from 'express';
import * as events from '../controllers/events.controller.js';
import { eventSchema, querySchema } from '../services/events.service.js';
import { loadItem } from '../middlewares/load-item.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
const submission = [
  (req, res, next) => { res.locals.eventForm = true; next(); },
  validate(eventSchema), events.save
];
router.get('/', validate(querySchema, 'query'), events.list);
router.get('/new', events.form);
router.post('/', ...submission);
router.get('/:id', loadItem, events.show);
router.get('/:id/edit', loadItem, events.form);
router.post('/:id', loadItem, ...submission);
router.post('/:id/delete', loadItem, events.remove);
export default router;
