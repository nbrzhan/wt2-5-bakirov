import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const defaultFile = fileURLToPath(new URL('../data/events.json', import.meta.url));

export function createRepository(file = defaultFile) {
  let tail = Promise.resolve();
  const all = async () => JSON.parse(await readFile(file, 'utf8'));

  // Hold the queue through the service's conflict check and the atomic rename.
  function change(operation) {
    const job = tail.then(async () => {
      const events = await all();
      const result = operation(events);
      await writeFile(file + '.tmp', JSON.stringify(events, null, 2) + '\n');
      await rename(file + '.tmp', file);
      return result;
    });
    tail = job.catch(() => {});
    return job;
  }

  return { all, change };
}
