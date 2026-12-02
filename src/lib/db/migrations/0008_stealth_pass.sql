-- 0008_stealth_pass.sql: Zero-Knowledge Password & Secrets Manager Schema
CREATE TABLE IF NOT EXISTS stealth_pass_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('login', 'card', 'identity', 'totp', 'secret')),
  folder_id TEXT,
  title TEXT NOT NULL,
  encrypted_data TEXT NOT NULL,
  iv TEXT NOT NULL,
  key_version INTEGER DEFAULT 1,
  favorite INTEGER DEFAULT 0,
  is_trashed INTEGER DEFAULT 0,
  trashed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_pass_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_pass_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  item_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_pass_devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT,
  device_name TEXT,
  browser TEXT,
  os TEXT,
  ip_address TEXT,
  last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_current INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stealth_pass_emergency (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  delay_days INTEGER DEFAULT 7,
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pass_user_ws ON stealth_pass_items(user_id, workspace_id, category, is_trashed);
CREATE INDEX IF NOT EXISTS idx_pass_folders_user_ws ON stealth_pass_folders(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_pass_audit_user_ws ON stealth_pass_audit(user_id, workspace_id);
