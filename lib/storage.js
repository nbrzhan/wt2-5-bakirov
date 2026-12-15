import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { validate } from './validate.js';

const defaultFile = fileURLToPath(new URL('../data/history.json', import.meta.url));

function validRecord(row) {
  if (!row?.input || !row.result || typeof row.id !== 'string' ||
      !Number.isFinite(Date.parse(row.createdAt))) return false;
  const { category, discounts, ...amounts } = row.result;
  const raw = Object.fromEntries(Object.entries(row.input).map(([k, v]) => [k, String(v)]));
  return validate(raw).ok && row.input.buyerType === category &&
    ['pricePerTicket', 'subtotal', 'serviceFee', 'total'].every(k => Number.isFinite(amounts[k])) &&
    Array.isArray(discounts) && discounts.every(d => typeof d?.label === 'string' && Number.isFinite(d.percent));
}

export function createStorage(file = defaultFile) {
  // A single queue protects the entire read-modify-write operation, including deletes.
  let tail = Promise.resolve();
  function queue(operation) {
    const job = tail.then(operation);
    tail = job.catch(() => {}); // The caller still sees the rejection. Later jobs can run.
    return job;
  }

  async function save(rows) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(rows, null, 2) + '\n');
    await rename(file + '.tmp', file);
  }

  async function read() {
    try {
      const rows = JSON.parse(await readFile(file, 'utf8'));
      if (!Array.isArray(rows) || !rows.every(validRecord)) throw new Error('Invalid history format');
      return rows;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await save([]);
      return [];
    }
  }

  return {
    list(limit) {
      return queue(async () => (await read()).reverse().slice(0, limit));
    },
    append(input, result) {
      return queue(async () => {
        const rows = await read();
        const row = { id: randomUUID(), input, result, createdAt: new Date().toISOString() };
        rows.push(row);
        await save(rows);
        return row;
      });
    },
    clear() {
      return queue(async () => {
        await read();
        await save([]);
      });
    }
  };
}
