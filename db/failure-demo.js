// Separate loopback process for the negative Postman request. Never change the primary server.
import './pool.js';
process.env.PORT = process.env.FAILURE_PORT || '3099';
process.env.GEOCODING_URL = 'http://127.0.0.1:1/unavailable';
await import('../server.js');
