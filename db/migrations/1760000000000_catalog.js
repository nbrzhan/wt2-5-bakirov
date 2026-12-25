import { readFileSync } from 'node:fs';

export function up(pgm) {
  pgm.sql(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
}
export function down(pgm) {
  pgm.sql('DROP TABLE api_cache, quotes, tickets, buyers, events, venues');
}
