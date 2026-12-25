export function up(pgm) {
  pgm.createIndex('quotes', ['created_at', 'id']);
  pgm.createIndex('api_cache', 'fetched_at');
  pgm.createIndex('tickets', ['event_id', 'created_at']);
}
export function down(pgm) {
  pgm.dropIndex('tickets', ['event_id', 'created_at']);
  pgm.dropIndex('api_cache', 'fetched_at');
  pgm.dropIndex('quotes', ['created_at', 'id']);
}
