/**
 * STEALTHRELAY PRODUCT REGISTRY & MODULAR ARCHITECTURE MANIFEST
 * 
 * Every product in StealthRelay adheres to this autonomous structure:
 * - src/products/[product_id]/index.ts       -> Product manifest & exports
 * - src/products/[product_id]/schema.sql     -> Database table declarations & indexes
 * - src/products/[product_id]/README.md      -> Specification & capabilities for AI agents
 */

export interface StealthProductMetadata {
  id: string;
  name: string;
  badge?: string;
  description: string;
  route: string;
  apiPrefix: string;
  dbTables: string[];
  encryptionModel: 'CLIENT_AES_GCM' | 'ML_KEM_768_POST_QUANTUM' | 'ZERO_KNOWLEDGE_DEK' | 'EPHEMERAL_BURN';
}

export const STEALTH_PRODUCTS: Record<string, StealthProductMetadata> = {
  relay: {
    id: 'relay',
    name: 'Stealth Relay',
    description: 'Anonymous email masking and anti-tracking relay forwarder',
    route: '/stealthrelay',
    apiPrefix: '/api/relay',
    dbTables: ['relay_aliases', 'relay_logs', 'relay_rate_limits', 'custom_domains'],
    encryptionModel: 'ZERO_KNOWLEDGE_DEK'
  },
  vanish: {
    id: 'vanish',
    name: 'Stealth Vanish',
    badge: 'Ephemeral',
    description: 'Burn-on-read ephemeral secrets and zero-log link sharing',
    route: '/stealthvanish',
    apiPrefix: '/api/secret',
    dbTables: ['secrets', 'secrets_audit'],
    encryptionModel: 'EPHEMERAL_BURN'
  },
  vault: {
    id: 'vault',
    name: 'Stealth Vault',
    badge: 'Persistent Vault',
    description: 'Zero-knowledge persistent client-side encrypted credential & file storage',
    route: '/stealthvault',
    apiPrefix: '/api/vault',
    dbTables: ['vault_items', 'vault_categories', 'vault_item_tags', 'vault_audit'],
    encryptionModel: 'CLIENT_AES_GCM'
  },
  pass: {
    id: 'pass',
    name: 'Stealth Pass',
    badge: 'Zero-Knowledge',
    description: 'Zero-knowledge password manager with cryptographic breach audits',
    route: '/stealthpass',
    apiPrefix: '/api/pass',
    dbTables: ['stealth_pass_items', 'stealth_pass_categories', 'stealth_pass_tags', 'stealth_pass_item_tags', 'stealth_pass_audit'],
    encryptionModel: 'CLIENT_AES_GCM'
  },
  notes: {
    id: 'notes',
    name: 'Stealth Notes',
    badge: 'Zero-Knowledge',
    description: 'Encrypted sovereign note-taking with versioning and notebook organization',
    route: '/stealthnotes',
    apiPrefix: '/api/notes',
    dbTables: ['stealth_notes_items', 'stealth_notes_notebooks', 'stealth_notes_versions', 'stealth_notes_tags', 'stealth_notes_audit'],
    encryptionModel: 'CLIENT_AES_GCM'
  },
  tasks: {
    id: 'tasks',
    name: 'Stealth Tasks',
    badge: 'Zero-Knowledge',
    description: 'Zero-knowledge task board and encrypted productivity manager',
    route: '/stealthtasks',
    apiPrefix: '/api/tasks',
    dbTables: ['stealth_tasks_items', 'stealth_tasks_lists', 'stealth_tasks_audit'],
    encryptionModel: 'CLIENT_AES_GCM'
  },
  calendar: {
    id: 'calendar',
    name: 'Stealth Calendar',
    badge: 'Post-Quantum',
    description: 'NIST FIPS 203 ML-KEM-768 post-quantum encrypted sovereign calendar',
    route: '/stealthcalendar',
    apiPrefix: '/api/calendar',
    dbTables: ['stealth_calendar_calendars', 'stealth_calendar_events', 'stealth_calendar_attendees'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  },
  contacts: {
    id: 'contacts',
    name: 'Stealth Contacts',
    badge: 'Post-Quantum',
    description: 'Zero-knowledge address book with confidential search tokens and CardDAV sync',
    route: '/stealthcontacts',
    apiPrefix: '/api/contacts',
    dbTables: ['stealth_contacts', 'stealth_contacts_groups', 'stealth_contacts_group_members'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  },
  bookings: {
    id: 'bookings',
    name: 'Stealth Bookings',
    badge: 'Post-Quantum',
    description: 'Zero-knowledge appointment booking portal, schedule overrides, and email notifications',
    route: '/stealthbookings',
    apiPrefix: '/api/bookings',
    dbTables: ['stealth_calendar_booking_pages', 'stealth_calendar_booking_slots', 'stealth_calendar_booking_rules'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  },
  meeting: {
    id: 'meeting',
    name: 'Stealth Meeting',
    badge: 'E2EE • Post-Quantum',
    description: 'Zero-knowledge E2EE post-quantum conferencing, SFrame media encryption, breakout rooms, and client-encrypted recording',
    route: '/stealthmeeting',
    apiPrefix: '/api/meeting',
    dbTables: ['stealth_meetings', 'stealth_meeting_recordings', 'stealth_meeting_transcripts'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  },
  chat: {
    id: 'chat',
    name: 'Stealth Chat',
    badge: 'PQC • Sovereign Enclave',
    description: 'Zero-knowledge post-quantum ephemeral messaging, GF(2^8) Shamir 2-of-3 threshold sharding, MLS RFC 9420 forward secrecy, and forensic watermarking',
    route: '/stealthchat',
    apiPrefix: '/api/chat',
    dbTables: ['stealth_chat_auth'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  },
  crm: {
    id: 'crm',
    name: 'Stealth CRM',
    badge: 'PQC • Confidential CRM',
    description: 'Zero-metadata confidential relationship manager for privileged M&A, legal, wealth, and executive workflows',
    route: '/stealthcrm',
    apiPrefix: '/api/crm',
    dbTables: ['crm_companies', 'crm_pipelines', 'crm_deals', 'crm_contacts_link', 'crm_audit'],
    encryptionModel: 'ML_KEM_768_POST_QUANTUM'
  }
};


