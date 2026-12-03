-- 0012_stealth_calendar.sql: Zero-Knowledge Post-Quantum Encrypted Calendar Schema

CREATE TABLE IF NOT EXISTS stealth_calendar_calendars (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#111111',
  encrypted_key TEXT NOT NULL,
  iv TEXT NOT NULL,
  key_version INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_calendar_events (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  encrypted_data TEXT NOT NULL,
  iv TEXT NOT NULL,
  start_at DATETIME NOT NULL,
  end_at DATETIME NOT NULL,
  is_all_day INTEGER DEFAULT 0,
  recurrence TEXT DEFAULT 'none',
  encrypted_key TEXT,
  key_version INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_trashed INTEGER DEFAULT 0
);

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
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_calendar_booking_slots (
  id TEXT PRIMARY KEY,
  booking_page_id TEXT NOT NULL,
  date TEXT NOT NULL,
  busy_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_calendar_attendees (
  event_id TEXT NOT NULL,
  email TEXT NOT NULL,
  encrypted_key TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  PRIMARY KEY (event_id, email)
);

CREATE INDEX IF NOT EXISTS idx_cal_user ON stealth_calendar_events(user_id, workspace_id, calendar_id, start_at);
CREATE INDEX IF NOT EXISTS idx_cal_events_time ON stealth_calendar_events(user_id, start_at, end_at, is_trashed);
CREATE INDEX IF NOT EXISTS idx_cal_booking_slug ON stealth_calendar_booking_pages(slug, is_active);
CREATE INDEX IF NOT EXISTS idx_cal_booking_slots ON stealth_calendar_booking_slots(booking_page_id, date);
CREATE INDEX IF NOT EXISTS idx_cal_calendars_user ON stealth_calendar_calendars(user_id, workspace_id);
