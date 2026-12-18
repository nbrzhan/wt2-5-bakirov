export function logger(req, res, next) {
  const start = performance.now();
  res.on('finish', () => {
    console.log(req.method, req.originalUrl, res.statusCode, (performance.now() - start).toFixed(1) + 'ms');
  });
  next();
}
