-- STEALTH MEETING DATABASE SCHEMA
CREATE TABLE IF NOT EXISTS stealth_meetings (
  id TEXT PRIMARY KEY,
  room_slug TEXT UNIQUE NOT NULL,
  host_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  encrypted_config TEXT NOT NULL,
  iv TEXT NOT NULL,
  ml_kem_pubkey TEXT NOT NULL,
  is_locked INTEGER DEFAULT 0,
  mls_epoch INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_meeting_recordings (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  iv TEXT NOT NULL,
  duration INTEGER DEFAULT 0,
  size_bytes INTEGER DEFAULT 0,
  encrypted_metadata TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_meeting_transcripts (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL,
  encrypted_notes TEXT NOT NULL,
  iv TEXT NOT NULL,
  ai_summary_enc TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_meetings_slug ON stealth_meetings(room_slug);
CREATE INDEX IF NOT EXISTS idx_meetings_host ON stealth_meetings(host_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_meeting_recs ON stealth_meeting_recordings(meeting_id);
