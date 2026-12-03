-- 0010_stealth_notes.sql: Zero-Knowledge Encrypted Notes & Knowledge Base

CREATE TABLE IF NOT EXISTS stealth_notes_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  notebook_id TEXT,
  title TEXT NOT NULL,
  encrypted_data TEXT NOT NULL,
  iv TEXT NOT NULL,
  key_version INTEGER DEFAULT 1,
  is_favorite INTEGER DEFAULT 0,
  is_trashed INTEGER DEFAULT 0,
  trashed_at DATETIME,
  version INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_notes_notebooks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT DEFAULT 'book',
  color TEXT DEFAULT '#111111',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_notes_versions (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  encrypted_data TEXT NOT NULL,
  iv TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_notes_tags (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#111111',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_notes_item_tags (
  note_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY(note_id, tag_id)
);

CREATE TABLE IF NOT EXISTS stealth_notes_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  note_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notes_user_ws ON stealth_notes_items(user_id, workspace_id, is_trashed, notebook_id);
CREATE INDEX IF NOT EXISTS idx_notes_notebooks_user_ws ON stealth_notes_notebooks(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_notes_versions_note ON stealth_notes_versions(note_id, version);
CREATE INDEX IF NOT EXISTS idx_notes_tags_user ON stealth_notes_tags(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_notes_audit_user ON stealth_notes_audit(user_id, workspace_id);
