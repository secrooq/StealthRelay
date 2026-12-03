-- 0011_stealth_notes_extended.sql: Extended capabilities for Stealth Notes v1.1
-- Adds support for Archive, Sticky/Pin, Note Color, Individual Password, and Reminders

ALTER TABLE stealth_notes_items ADD COLUMN is_archived INTEGER DEFAULT 0;
ALTER TABLE stealth_notes_items ADD COLUMN is_pinned INTEGER DEFAULT 0;
ALTER TABLE stealth_notes_items ADD COLUMN color TEXT DEFAULT '#FFFFFF';
ALTER TABLE stealth_notes_items ADD COLUMN has_password INTEGER DEFAULT 0;
ALTER TABLE stealth_notes_items ADD COLUMN reminder_at DATETIME;

CREATE INDEX IF NOT EXISTS idx_notes_archived ON stealth_notes_items(user_id, workspace_id, is_archived);
CREATE INDEX IF NOT EXISTS idx_notes_pinned ON stealth_notes_items(user_id, workspace_id, is_pinned);
