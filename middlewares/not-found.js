export function notFound(req, res, next) {
  const methods = new Map([['/', 'GET'], ['/calculate', 'POST'], ['/api/history', 'GET, DELETE']]);
  const allow = methods.get(req.path);
  if (allow) res.set('Allow', allow);
  next(Object.assign(new Error(allow ? 'Method not allowed' : 'Page not found'), { status: allow ? 405 : 404 }));
}
