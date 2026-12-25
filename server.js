import app from './app.js';
import { pool } from './db/pool.js';

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, '127.0.0.1', () => console.log('Gatefold http://127.0.0.1:' + port));
let closing = false;
function close() {
  if (closing) return;
  closing = true;
  server.close(async () => { await pool.end(); });
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
