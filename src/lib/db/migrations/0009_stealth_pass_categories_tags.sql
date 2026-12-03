-- 0009_stealth_pass_categories_tags.sql
CREATE TABLE IF NOT EXISTS stealth_pass_categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT DEFAULT 'tag',
  color TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stealth_pass_tags (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pass_cats_user_ws ON stealth_pass_categories(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_pass_tags_user_ws ON stealth_pass_tags(user_id, workspace_id);
