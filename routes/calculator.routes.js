import { Router } from 'express';
import * as controller from '../controllers/calculator.controller.js';

const router = Router();
router.get('/calculator', controller.calculator);
router.post('/calculate', controller.quote);
router.get('/history', controller.history);
export default router;
