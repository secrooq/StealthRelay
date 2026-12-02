-- STEALTH BOOKINGS DATABASE SCHEMA (Cloudflare D1 & SQLite)
CREATE TABLE IF NOT EXISTS stealth_calendar_booking_pages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  duration INTEGER DEFAULT 30,
  encrypted_config TEXT NOT NULL,
  iv TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_calendar_booking_slots (
  id TEXT PRIMARY KEY,
  booking_page_id TEXT NOT NULL,
  date TEXT NOT NULL,
  busy_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_calendar_booking_rules (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  event_type_id TEXT,
  trigger_type TEXT NOT NULL,
  offset_value INTEGER DEFAULT 1,
  offset_unit TEXT DEFAULT 'hours',
  custom_subject TEXT,
  custom_body TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cal_booking_slug ON stealth_calendar_booking_pages(slug, is_active);
CREATE INDEX IF NOT EXISTS idx_cal_booking_slots ON stealth_calendar_booking_slots(booking_page_id, date);
