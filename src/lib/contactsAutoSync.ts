import {
  encryptContact,
  decryptContact,
  importRawContactsKey,
  type ContactPayload,
} from './contactsCrypto';

interface EncryptedContactRecord {
  id: string;
  encrypted_data: string;
  iv: string;
}

export interface AutoSaveContactInput {
  email: string;
  name?: string;
  organization?: string;
  category?: string;
  sourceProduct: string;
  tags?: string[];
}

const SYNCED_EMAILS_CACHE_KEY = 'stealth_contacts_autosynced_emails_v1';
const PENDING_SYNC_QUEUE_KEY = 'stealth_contacts_pending_sync_v1';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getCachedSyncedEmails(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(SYNCED_EMAILS_CACHE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((e: string) => e.toLowerCase())) : new Set();
  } catch {
    return new Set();
  }
}

function markEmailCachedSynced(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    const set = getCachedSyncedEmails();
    set.add(email.trim().toLowerCase());
    localStorage.setItem(SYNCED_EMAILS_CACHE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage quota errors
  }
}

function deriveNameFromEmail(email: string, providedName?: string): { firstName: string; lastName: string } {
  const cleanName = (providedName || '').trim();
  if (cleanName && !cleanName.includes('@')) {
    const parts = cleanName.split(/\s+/);
    return {
      firstName: parts[0] || cleanName,
      lastName: parts.slice(1).join(' '),
    };
  }
  const localPart = email.split('@')[0] || 'Contact';
  const words = localPart
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return {
    firstName: words[0] || 'Contact',
    lastName: words.slice(1).join(' '),
  };
}

function buildContactPayload(input: AutoSaveContactInput): ContactPayload {
  const normalizedEmail = input.email.trim().toLowerCase();
  const { firstName, lastName } = deriveNameFromEmail(normalizedEmail, input.name);
  const productTag = `#${input.sourceProduct.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const rawTags = ['#auto-saved', productTag, ...(input.tags || [])];
  const tags = Array.from(
    new Set(
      rawTags
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
    )
  );

  return {
    firstName,
    lastName,
    company: input.organization || '',
    jobTitle: '',
    organization: input.organization || 'Collaborators',
    category: input.category || 'Collaborators',
    notes: `Automatically saved from ${input.sourceProduct} invite.`,
    tags,
    emails: [
      {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `email_${Date.now()}`,
        type: 'work',
        email: normalizedEmail,
        isPrimary: true,
      },
    ],
    phones: [],
    urls: [],
    socials: [],
    updatedAt: new Date().toISOString(),
  };
}

function queuePendingContact(input: AutoSaveContactInput): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(PENDING_SYNC_QUEUE_KEY);
    const existing: AutoSaveContactInput[] = raw ? JSON.parse(raw) : [];
    const normalizedEmail = input.email.trim().toLowerCase();
    if (!existing.some((item) => item.email.trim().toLowerCase() === normalizedEmail)) {
      existing.push({ ...input, email: normalizedEmail });
      localStorage.setItem(PENDING_SYNC_QUEUE_KEY, JSON.stringify(existing));
    }
  } catch {
    // Ignore storage errors
  }
}

async function fetchExistingEmailsSet(contactsKey: CryptoKey): Promise<Set<string>> {
  const existingEmails = new Set<string>();
  try {
    const res = await fetch('/api/contacts?tab=all');
    if (!res.ok) return existingEmails;
    const data = await res.json();
    const records: EncryptedContactRecord[] = data.contacts || [];
    for (const rec of records) {
      try {
        const payload = await decryptContact(rec.encrypted_data, rec.iv, contactsKey);
        for (const e of payload.emails || []) {
          if (e.email) existingEmails.add(e.email.trim().toLowerCase());
        }
      } catch {
        // Ignore undecryptable records
      }
    }
  } catch {
    // Ignore network errors
  }
  return existingEmails;
}

/**
 * Automatically encrypts and saves an invited/collaborating email into Stealth Contacts
 * if it is not already present. Safe to call fire-and-forget from any product.
 */
export async function autoSaveEmailToStealthContacts(input: AutoSaveContactInput): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const normalizedEmail = (input.email || '').trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) return false;

  const cached = getCachedSyncedEmails();
  if (cached.has(normalizedEmail)) return false;

  const rawKey = sessionStorage.getItem('stealth_vault_key');
  if (!rawKey) {
    queuePendingContact(input);
    return false;
  }

  try {
    const contactsKey = await importRawContactsKey(rawKey);
    const existingEmails = await fetchExistingEmailsSet(contactsKey);
    if (existingEmails.has(normalizedEmail)) {
      markEmailCachedSynced(normalizedEmail);
      return false;
    }

    const payload = buildContactPayload(input);
    const encrypted = await encryptContact(payload, contactsKey);

    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encrypted_data: encrypted.ciphertextBase64,
        iv: encrypted.ivBase64,
        blind_tokens: encrypted.blindTokens,
        organization: payload.organization,
        category: payload.category,
        dateOfBirth: payload.dateOfBirth,
      }),
    });

    if (res.ok) {
      markEmailCachedSynced(normalizedEmail);
      return true;
    }
  } catch {
    queuePendingContact(input);
  }
  return false;
}

/**
 * Flushes any queued contacts that were invited before the vault key was loaded.
 */
export async function flushPendingAutoSyncedContacts(contactsKey: CryptoKey): Promise<number> {
  if (typeof window === 'undefined') return 0;
  let pending: AutoSaveContactInput[] = [];
  try {
    const raw = localStorage.getItem(PENDING_SYNC_QUEUE_KEY);
    if (!raw) return 0;
    pending = JSON.parse(raw);
    if (!Array.isArray(pending) || pending.length === 0) return 0;
  } catch {
    return 0;
  }

  const existingEmails = await fetchExistingEmailsSet(contactsKey);
  let savedCount = 0;

  for (const item of pending) {
    const email = (item.email || '').trim().toLowerCase();
    if (!isValidEmail(email) || existingEmails.has(email)) {
      markEmailCachedSynced(email);
      continue;
    }
    try {
      const payload = buildContactPayload(item);
      const encrypted = await encryptContact(payload, contactsKey);
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encrypted_data: encrypted.ciphertextBase64,
          iv: encrypted.ivBase64,
          blind_tokens: encrypted.blindTokens,
          organization: payload.organization,
          category: payload.category,
          dateOfBirth: payload.dateOfBirth,
        }),
      });
      if (res.ok) {
        existingEmails.add(email);
        markEmailCachedSynced(email);
        savedCount++;
      }
    } catch {
      // Skip failed item
    }
  }

  try {
    localStorage.removeItem(PENDING_SYNC_QUEUE_KEY);
  } catch {
    // Ignore
  }
  return savedCount;
}
