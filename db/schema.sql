CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city text NOT NULL CHECK (length(trim(city)) BETWEEN 2 AND 80),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX venue_identity ON venues (lower(city), lower(name));
CREATE INDEX venue_city_search ON venues USING gin (city gin_trgm_ops);
CREATE INDEX venue_name_search ON venues USING gin (name gin_trgm_ops);

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
  category text NOT NULL CHECK (category IN ('Music','Sport','Theatre','Workshop','Conference')),
  starts_at timestamptz NOT NULL,
  price numeric(12,2) NOT NULL CHECK (price BETWEEN 0 AND 10000000),
  capacity int NOT NULL CHECK (capacity BETWEEN 1 AND 1000000),
  sold int NOT NULL DEFAULT 0 CHECK (sold BETWEEN 0 AND capacity),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT venue_slot UNIQUE (venue_id, starts_at)
);
CREATE INDEX event_title_search ON events USING gin (title gin_trgm_ops);
CREATE INDEX event_category_search ON events USING gin (category gin_trgm_ops);
CREATE INDEX event_start ON events (starts_at, id);

CREATE TABLE buyers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  buyer_email text NOT NULL REFERENCES buyers(email) ON DELETE RESTRICT,
  seat text NOT NULL CHECK (seat = upper(trim(seat)) AND length(seat) BETWEEN 1 AND 20),
  price_paid numeric(12,2) NOT NULL CHECK (price_paid BETWEEN 0 AND 10000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT event_seat UNIQUE (event_id, seat)
);
CREATE INDEX tickets_by_buyer ON tickets (buyer_email);

CREATE TABLE quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  input jsonb NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE api_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
