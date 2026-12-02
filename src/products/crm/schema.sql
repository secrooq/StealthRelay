-- Database schema for Stealth CRM v1.0 (Confidential Relationship Manager)
-- All sensitive data is client-side encrypted (AES-256-GCM / Post-Quantum ML-KEM-768)
-- Searchable queries rely on blind HMAC-SHA256 indexing to eliminate server-side metadata leakage

CREATE TABLE IF NOT EXISTS crm_companies (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  encrypted_name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EUR',
  encrypted_custom_currencies_json TEXT,
  hmac TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_pipelines (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  encrypted_stages_json TEXT NOT NULL,
  hmac TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_deals (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  encrypted_name TEXT NOT NULL,
  encrypted_company_name TEXT NOT NULL,
  encrypted_amount TEXT NOT NULL,
  stage TEXT NOT NULL,
  company_hmac TEXT NOT NULL,
  contact_id TEXT,
  closing_date TEXT,
  encrypted_description TEXT,
  encrypted_product TEXT,
  category TEXT,
  tags TEXT,
  hmac TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Contacts linkage (ephemeral_rooms_count and vault_docs_count are DERIVED dynamically via queries, not stored)
CREATE TABLE IF NOT EXISTS crm_contacts_link (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  contact_id TEXT NOT NULL,
  verified_badge TEXT DEFAULT 'ML-DSA-65',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Audit timeline events are encrypted and event_type is pseudonymized via blind HMAC
CREATE TABLE IF NOT EXISTS crm_audit (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  deal_id TEXT,
  encrypted_event TEXT NOT NULL,
  event_type_hmac TEXT NOT NULL,
  hmac TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crm_companies_owner ON crm_companies(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_pipelines_company ON crm_pipelines(company_id);
CREATE INDEX IF NOT EXISTS idx_crm_deals_company ON crm_deals(company_id, stage);
CREATE INDEX IF NOT EXISTS idx_crm_deals_owner ON crm_deals(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_deals_hmac ON crm_deals(hmac);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_link ON crm_contacts_link(company_id, contact_id);
CREATE INDEX IF NOT EXISTS idx_crm_audit_company ON crm_audit(company_id, timestamp);
