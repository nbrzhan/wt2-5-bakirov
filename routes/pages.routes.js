import { Router } from 'express';
const router = Router();
router.get('/', (req, res) => res.render('home', { title: 'Gatefold' }));
router.get('/about', (req, res) => res.render('about', { title: 'About' }));
router.get('/revenue', async (req, res) => {
  res.render('revenue', {title: 'Ticket revenue', rows: await req.app.locals.revenue({})});
});
export default router;
