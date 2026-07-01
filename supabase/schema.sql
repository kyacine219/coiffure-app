-- Coiffure Rendez-Vous – Supabase Schema

CREATE TABLE bookings (
  id          UUID  DEFAULT gen_random_uuid() PRIMARY KEY,
  full_name   TEXT  NOT NULL,
  phone       TEXT  NOT NULL,
  date        DATE  NOT NULL,
  time        TIME  NOT NULL,
  message     TEXT,
  status      TEXT  DEFAULT 'pending',
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE services (
  id      UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name    TEXT    NOT NULL,
  price   NUMERIC NOT NULL,
  duration INT
);

CREATE TABLE shop_config (
  id            INT   DEFAULT 1 PRIMARY KEY,
  salon_name    TEXT,
  address       TEXT,
  working_hours JSONB,
  social_links  JSONB
);