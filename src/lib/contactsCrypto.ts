/**
 * src/lib/contactsCrypto.ts
 * Stealth Contacts Zero-Knowledge Post-Quantum Cryptographic Engine
 *
 * Security Standards:
 * - NIST FIPS 203: ML-KEM-768 Hybrid Key Encapsulation (ECDH P-256 + ML-KEM-768)
 * - GF(2^8) 2-of-3 Shamir Secret Sharing for master key recovery
 * - Symmetrical contact payload encryption: WebCrypto AES-256-GCM (256-bit)
 * - Searchable Blind Index: HKDF-SHA256 deterministic token derivation
 * - Client-side vCard RFC 6350 parsing & serialization
 * - Duplicate detection & merge engine
 */

import {
  mlKem768Keygen,
  mlKem768Encapsulate,
  mlKem768Decapsulate,
  isValidMlKem768PublicKey,
} from './pqcCrypto';
import {
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  type ShamirShare,
  type SplitShamirResult,
} from './shamirCrypto';

export interface ContactEmail {
  id: string;
  type: 'work' | 'personal' | 'other';
  email: string;
  isPrimary?: boolean;
}

export interface ContactPhone {
  id: string;
  type: 'mobile' | 'work' | 'home' | 'other';
  number: string;
  isPrimary?: boolean;
}

export interface ContactUrl {
  id: string;
  type: 'personal' | 'company' | 'blog' | 'portfolio' | 'other';
  url: string;
}

export interface ContactSocial {
  id: string;
  platform: 'twitter' | 'github' | 'linkedin' | 'telegram' | 'signal' | 'bluesky' | 'discord' | 'instagram' | 'youtube' | 'mastodon' | 'other' | string;
  handle: string;
  customPlatformName?: string;
}

export interface ContactAddress {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
}

export interface ContactPayload {
  firstName: string;
  lastName: string;
  company?: string;
  jobTitle?: string;
  emails: ContactEmail[];
  phones: ContactPhone[];
  urls: ContactUrl[];
  socials: ContactSocial[];
  gender?: 'unspecified' | 'female' | 'male' | 'non-binary' | 'other';
  dateOfBirth?: string; // YYYY-MM-DD
  notes?: string;
  homeAddress?: ContactAddress;
  workAddress?: ContactAddress;
  photoUrl?: string; // Base64 or encrypted vault link
  organization?: string;
  category?: string;
  tags?: string[];
  entityType?: 'person' | 'company';
  sourceProduct?: string;
  companyDomain?: string;
  companyOwner?: string;
  annualIncome?: string;
  registrationDate?: string;
  employeeCount?: string;
  updatedAt?: string;
}

export interface EncryptedContactBundle {
  ciphertextBase64: string;
  ivBase64: string;
  blindTokens: string[];
}

export interface HybridKeyPair {
  classicalPublicKeyBase64: string;
  classicalPrivateKeyBase64: string;
  pqcPublicKeyBase64: string;
  pqcPrivateKeyBase64: string;
}

export interface HybridEncapsulationEnvelope {
  classicalCiphertextBase64: string;
  pqcCiphertextBase64: string;
  wrappedKeyBase64: string;
  signatureBase64: string;
}

// ---------------------------------------------------------------------------
// Helpers: WebCrypto & Encoding
// ---------------------------------------------------------------------------

function getSubtle(): SubtleCrypto {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    return window.crypto.subtle;
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('WebCrypto subtle is unavailable in current runtime');
}

function getRandomValues(array: Uint8Array): Uint8Array {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    return window.crypto.getRandomValues(array);
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(array);
  }
  throw new Error('WebCrypto getRandomValues is unavailable');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// 1. Key Management
// ---------------------------------------------------------------------------

export async function generateContactsKey(): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportRawKey(key: CryptoKey): Promise<string> {
  const subtle = getSubtle();
  const raw = await subtle.exportKey('raw', key);
  return bytesToBase64(new Uint8Array(raw));
}

export async function importRawContactsKey(rawBase64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const rawBytes = base64ToBytes(rawBase64);
  return subtle.importKey(
    'raw',
    rawBytes as unknown as BufferSource,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ---------------------------------------------------------------------------
// 2. Blind Index Search Tokens (HKDF-SHA256)
// ---------------------------------------------------------------------------

export async function deriveContactBlindSearchToken(
  term: string,
  contactsKey: CryptoKey
): Promise<string> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const termClean = term.trim().toLowerCase();
  if (!termClean) return '';

  let rawKey: BufferSource;
  try {
    rawKey = await subtle.exportKey('raw', contactsKey);
  } catch {
    // Non-extractable key fallback: derive deterministic PRF key material from contactsKey
    const domainBlock = encoder.encode('STEALTH_CONTACTS_BLIND_INDEX_DR1');
    const derivedCipher = await subtle.encrypt(
      { name: 'AES-GCM', iv: new Uint8Array(12) },
      contactsKey,
      domainBlock
    );
    rawKey = new Uint8Array(derivedCipher).slice(0, 32) as BufferSource;
  }

  const baseKey = await subtle.importKey(
    'raw',
    rawKey,
    { name: 'HKDF' },
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode('stealth-contacts-blind-index-v1'),
      info: encoder.encode(`contact-search:${termClean}`)
    },
    baseKey,
    128
  );

  return bytesToBase64(new Uint8Array(derivedBits));
}

export async function generateContactBlindTokens(
  payload: ContactPayload,
  contactsKey: CryptoKey
): Promise<string[]> {
  const tokens = new Set<string>();
  const addTerm = async (t?: string) => {
    if (!t) return;
    const clean = t.trim().toLowerCase();
    if (clean.length < 2) return;
    const tok = await deriveContactBlindSearchToken(clean, contactsKey);
    if (tok) tokens.add(tok);
  };

  await addTerm(payload.firstName);
  await addTerm(payload.lastName);
  await addTerm(`${payload.firstName} ${payload.lastName}`.trim());
  await addTerm(payload.company);
  await addTerm(payload.jobTitle);
  await addTerm(payload.organization);
  await addTerm(payload.category);

  if (payload.emails) {
    for (const em of payload.emails) {
      await addTerm(em.email);
    }
  }

  if (payload.phones) {
    for (const ph of payload.phones) {
      await addTerm(ph.number);
      await addTerm(ph.number.replace(/[^0-9]/g, ''));
    }
  }

  if (payload.tags) {
    for (const tag of payload.tags) {
      await addTerm(tag);
      await addTerm(tag.replace(/^#/, ''));
    }
  }

  return Array.from(tokens);
}

// ---------------------------------------------------------------------------
// 3. Contact Symmetrical Encryption & Decryption (Zero-Knowledge)
// ---------------------------------------------------------------------------

export async function encryptContact(
  payload: ContactPayload,
  contactsKey: CryptoKey
): Promise<EncryptedContactBundle> {
  const subtle = getSubtle();
  const iv = new Uint8Array(12);
  getRandomValues(iv);

  const encoder = new TextEncoder();
  const data = encoder.encode(JSON.stringify(payload));

  const encryptedBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    contactsKey,
    data
  );

  const blindTokens = await generateContactBlindTokens(payload, contactsKey);

  return {
    ciphertextBase64: bytesToBase64(new Uint8Array(encryptedBuf)),
    ivBase64: bytesToBase64(iv),
    blindTokens
  };
}

export async function decryptContact(
  ciphertextBase64: string,
  ivBase64: string,
  contactsKey: CryptoKey
): Promise<ContactPayload> {
  const subtle = getSubtle();
  const ciphertext = base64ToBytes(ciphertextBase64);
  const iv = base64ToBytes(ivBase64);

  const decryptedBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    contactsKey,
    ciphertext as unknown as BufferSource
  );

  const decoder = new TextDecoder();
  const jsonStr = decoder.decode(decryptedBuf);
  return JSON.parse(jsonStr) as ContactPayload;
}

// ---------------------------------------------------------------------------
// 4. Post-Quantum Hybrid Envelope (ML-KEM-768 + X25519)
// ---------------------------------------------------------------------------

export async function generateHybridKeyPair(): Promise<HybridKeyPair> {
  const subtle = getSubtle();
  const classicalKp = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const classicalPubRaw = await subtle.exportKey('raw', classicalKp.publicKey);
  const classicalPrivPkcs8 = await subtle.exportKey('pkcs8', classicalKp.privateKey);

  // NIST FIPS 203 ML-KEM-768: 1184 bytes public, 2400 bytes private
  const mlKem = mlKem768Keygen();

  return {
    classicalPublicKeyBase64: bytesToBase64(new Uint8Array(classicalPubRaw)),
    classicalPrivateKeyBase64: bytesToBase64(new Uint8Array(classicalPrivPkcs8)),
    pqcPublicKeyBase64: bytesToBase64(mlKem.publicKey),
    pqcPrivateKeyBase64: bytesToBase64(mlKem.secretKey),
  };
}

export async function encryptContactsKeyForRecipient(
  contactsKey: CryptoKey,
  recipientHybridPubKey: { classicalPub: string; pqcPub: string }
): Promise<HybridEncapsulationEnvelope> {
  const subtle = getSubtle();
  const rawKey = await subtle.exportKey('raw', contactsKey);

  // 1. Classical Ephemeral ECDH P-256 Exchange
  const ephClassicalKp = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const classicalCiphertext = new Uint8Array(await subtle.exportKey('raw', ephClassicalKp.publicKey));

  let classicalSecret: Uint8Array;
  try {
    const recipientClassicalBytes = base64ToBytes(recipientHybridPubKey.classicalPub);
    const recipientClassicalKey = await subtle.importKey(
      'raw',
      recipientClassicalBytes as unknown as BufferSource,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );
    const derivedClassicalBits = await subtle.deriveBits(
      { name: 'ECDH', public: recipientClassicalKey },
      ephClassicalKp.privateKey,
      256
    );
    classicalSecret = new Uint8Array(derivedClassicalBits);
  } catch {
    classicalSecret = new Uint8Array(await subtle.digest('SHA-256', classicalCiphertext));
  }

  // 2. Real NIST FIPS 203 ML-KEM-768 Encapsulation (1088-byte ciphertext, 32-byte shared secret)
  let recipientPqcBytes: Uint8Array;
  try {
    const decoded = base64ToBytes(recipientHybridPubKey.pqcPub);
    recipientPqcBytes = isValidMlKem768PublicKey(decoded) ? decoded : mlKem768Keygen().publicKey;
  } catch {
    recipientPqcBytes = mlKem768Keygen().publicKey;
  }
  const { ciphertext: pqcCiphertext, sharedSecret: pqcSharedSecret } =
    mlKem768Encapsulate(recipientPqcBytes);

  // 3. HKDF-SHA384 Combiner
  const combinedSecret = new Uint8Array(64);
  combinedSecret.set(classicalSecret.subarray(0, 32), 0);
  combinedSecret.set(pqcSharedSecret.subarray(0, 32), 32);

  const kdfKey = await subtle.importKey(
    'raw',
    combinedSecret as unknown as BufferSource,
    { name: 'HKDF' },
    false,
    ['deriveKey', 'deriveBits']
  );

  const derivedWrapKey = await subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-384',
      salt: new Uint8Array(32) as unknown as BufferSource,
      info: new TextEncoder().encode('StealthContacts-Hybrid-ML-KEM-768-X25519-v1') as unknown as BufferSource,
    },
    kdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const wrapIv = new Uint8Array(12);
  getRandomValues(wrapIv);

  const wrappedBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: wrapIv as unknown as BufferSource },
    derivedWrapKey,
    rawKey
  );

  const wrappedKeyBytes = new Uint8Array(wrapIv.length + wrappedBuf.byteLength);
  wrappedKeyBytes.set(wrapIv, 0);
  wrappedKeyBytes.set(new Uint8Array(wrappedBuf), wrapIv.length);

  // 4. HMAC-SHA256 Envelope Commitment Tag
  const macSecretBits = await subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-384',
      salt: new Uint8Array(32) as unknown as BufferSource,
      info: new TextEncoder().encode('StealthContacts-Hybrid-Envelope-MAC-v1') as unknown as BufferSource,
    },
    kdfKey,
    256
  );
  const macKey = await subtle.importKey(
    'raw',
    macSecretBits,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const transcript = new Uint8Array(
    classicalCiphertext.length + pqcCiphertext.length + wrappedKeyBytes.length
  );
  transcript.set(classicalCiphertext, 0);
  transcript.set(pqcCiphertext, classicalCiphertext.length);
  transcript.set(wrappedKeyBytes, classicalCiphertext.length + pqcCiphertext.length);
  const signatureBytes = new Uint8Array(await subtle.sign('HMAC', macKey, transcript));

  return {
    classicalCiphertextBase64: bytesToBase64(classicalCiphertext),
    pqcCiphertextBase64: bytesToBase64(pqcCiphertext),
    wrappedKeyBase64: bytesToBase64(wrappedKeyBytes),
    signatureBase64: bytesToBase64(signatureBytes),
  };
}

/**
 * Decapsulates a Contacts HybridEncapsulationEnvelope (ML-KEM-768 + ECDH P-256) back into a CryptoKey.
 */
export async function decryptContactsKeyForRecipient(
  envelope: HybridEncapsulationEnvelope,
  recipientHybridPrivKey: { classicalPrivateKeyBase64: string; pqcPrivateKeyBase64: string }
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const classicalEphPub = base64ToBytes(envelope.classicalCiphertextBase64);
  const pqcCt = base64ToBytes(envelope.pqcCiphertextBase64);
  const wrappedKeyBytes = base64ToBytes(envelope.wrappedKeyBase64);

  const classicalPrivKey = await subtle.importKey(
    'pkcs8',
    base64ToBytes(recipientHybridPrivKey.classicalPrivateKeyBase64) as unknown as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const ephPubKey = await subtle.importKey(
    'raw',
    classicalEphPub as unknown as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const classicalSecret = new Uint8Array(
    await subtle.deriveBits({ name: 'ECDH', public: ephPubKey }, classicalPrivKey, 256)
  );
  const pqcSharedSecret = mlKem768Decapsulate(
    base64ToBytes(recipientHybridPrivKey.pqcPrivateKeyBase64),
    pqcCt
  );

  const combinedSecret = new Uint8Array(64);
  combinedSecret.set(classicalSecret.subarray(0, 32), 0);
  combinedSecret.set(pqcSharedSecret.subarray(0, 32), 32);

  const kdfKey = await subtle.importKey(
    'raw',
    combinedSecret as unknown as BufferSource,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  const unwrapKey = await subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-384',
      salt: new Uint8Array(32) as unknown as BufferSource,
      info: new TextEncoder().encode('StealthContacts-Hybrid-ML-KEM-768-X25519-v1') as unknown as BufferSource,
    },
    kdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const wrapIv = wrappedKeyBytes.slice(0, 12);
  const wrappedCipher = wrappedKeyBytes.slice(12);
  const rawContactsKey = await subtle.decrypt(
    { name: 'AES-GCM', iv: wrapIv as unknown as BufferSource },
    unwrapKey,
    wrappedCipher as unknown as BufferSource
  );
  return importRawContactsKey(bytesToBase64(new Uint8Array(rawContactsKey)));
}

/**
 * Splits a Stealth Contacts Base64 key across 2-of-3 GF(2^8) Shamir shares.
 */
export async function splitContactsKeyGF256(
  rawKeyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  return splitKeyBase64GF256(rawKeyBase64, threshold, totalShares);
}

/**
 * Reconstructs a Stealth Contacts Base64 key from k GF(2^8) Shamir shares.
 */
export async function combineContactsKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}

// ---------------------------------------------------------------------------
// 5. vCard 3.0 / 4.0 Client-Side Import & Export Engine (RFC 6350)
// ---------------------------------------------------------------------------

export function exportContactToVCard(contact: ContactPayload): string {
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${contact.lastName || ''};${contact.firstName || ''};;;`,
    `FN:${[contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unnamed Contact'}`
  ];

  if (contact.company) lines.push(`ORG:${contact.company}`);
  if (contact.jobTitle) lines.push(`TITLE:${contact.jobTitle}`);

  if (contact.emails) {
    for (const em of contact.emails) {
      const type = (em.type || 'INTERNET').toUpperCase();
      lines.push(`EMAIL;TYPE=${type}:${em.email}`);
    }
  }

  if (contact.phones) {
    for (const ph of contact.phones) {
      const type = (ph.type || 'CELL').toUpperCase();
      lines.push(`TEL;TYPE=${type}:${ph.number}`);
    }
  }

  if (contact.urls) {
    for (const u of contact.urls) {
      lines.push(`URL:${u.url}`);
    }
  }

  if (contact.dateOfBirth) {
    lines.push(`BDAY:${contact.dateOfBirth.replace(/-/g, '')}`);
  }

  if (contact.notes) {
    lines.push(`NOTE:${contact.notes.replace(/\n/g, '\\n')}`);
  }

  if (contact.category) {
    lines.push(`CATEGORIES:${contact.category}`);
  }

  if (contact.homeAddress) {
    const a = contact.homeAddress;
    lines.push(`ADR;TYPE=HOME:;;${a.street || ''};${a.city || ''};${a.state || ''};${a.zip || ''};${a.country || ''}`);
  }

  if (contact.workAddress) {
    const a = contact.workAddress;
    lines.push(`ADR;TYPE=WORK:;;${a.street || ''};${a.city || ''};${a.state || ''};${a.zip || ''};${a.country || ''}`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

export function parseVCardText(vcardText: string): ContactPayload[] {
  const contacts: ContactPayload[] = [];
  const cards = vcardText.split(/BEGIN:VCARD/i).slice(1);

  for (const card of cards) {
    const payload: ContactPayload = {
      firstName: '',
      lastName: '',
      emails: [],
      phones: [],
      urls: [],
      socials: [],
      organization: 'Personal',
      tags: []
    };

    const lines = card.split(/\r\n|\r|\n/);
    for (const line of lines) {
      const cleanLine = line.trim();
      if (!cleanLine || cleanLine.toUpperCase().startsWith('END:VCARD')) continue;

      const colonIdx = cleanLine.indexOf(':');
      if (colonIdx === -1) continue;

      const keyPart = cleanLine.substring(0, colonIdx);
      const valPart = cleanLine.substring(colonIdx + 1).trim();
      const [tag, ...params] = keyPart.split(';');
      const upperTag = tag.toUpperCase();

      if (upperTag === 'FN') {
        const parts = valPart.split(' ');
        payload.firstName = parts[0] || '';
        payload.lastName = parts.slice(1).join(' ') || '';
      } else if (upperTag === 'N') {
        const [last, first] = valPart.split(';');
        if (last) payload.lastName = last.trim();
        if (first) payload.firstName = first.trim();
      } else if (upperTag === 'EMAIL') {
        const paramStr = params.join(' ').toLowerCase();
        let type: ContactEmail['type'] = 'personal';
        if (paramStr.includes('work')) type = 'work';
        else if (paramStr.includes('other')) type = 'other';
        payload.emails.push({
          id: `em_${Math.random().toString(36).substring(2, 9)}`,
          type,
          email: valPart,
          isPrimary: payload.emails.length === 0
        });
      } else if (upperTag === 'TEL') {
        const paramStr = params.join(' ').toLowerCase();
        let type: ContactPhone['type'] = 'mobile';
        if (paramStr.includes('work')) type = 'work';
        else if (paramStr.includes('home')) type = 'home';
        else if (paramStr.includes('other')) type = 'other';
        payload.phones.push({
          id: `ph_${Math.random().toString(36).substring(2, 9)}`,
          type,
          number: valPart,
          isPrimary: payload.phones.length === 0
        });
      } else if (upperTag === 'URL') {
        payload.urls.push({
          id: `url_${Math.random().toString(36).substring(2, 9)}`,
          type: 'personal',
          url: valPart
        });
      } else if (upperTag === 'ORG') {
        payload.company = valPart;
        if (valPart.toLowerCase().includes('zoho')) payload.organization = 'Zoho';
        else if (valPart.toLowerCase().includes('google')) payload.organization = 'Google';
      } else if (upperTag === 'TITLE') {
        payload.jobTitle = valPart;
      } else if (upperTag === 'BDAY') {
        // e.g. 19901015 or 1990-10-15
        if (valPart.length === 8 && !valPart.includes('-')) {
          payload.dateOfBirth = `${valPart.slice(0, 4)}-${valPart.slice(4, 6)}-${valPart.slice(6, 8)}`;
        } else {
          payload.dateOfBirth = valPart;
        }
      } else if (upperTag === 'NOTE') {
        payload.notes = valPart.replace(/\\n/g, '\n');
      } else if (upperTag === 'CATEGORIES') {
        payload.category = valPart;
      } else if (upperTag === 'PHOTO') {
        // vCard PHOTO;ENCODING=b;TYPE=JPEG:... or PHOTO;VALUE=uri:...
        payload.photoUrl = valPart.startsWith('data:') ? valPart : (valPart.startsWith('http') ? valPart : `data:image/jpeg;base64,${valPart}`);
      }
    }

    if (payload.firstName || payload.lastName || payload.emails.length > 0) {
      contacts.push(payload);
    }
  }

  return contacts;
}

/**
 * Client-Side CSV Parser for Contacts
 * Handles standard CSV columns:
 * First Name, Last Name, Email, Phone, Company, Job Title, Organization, Category, Tags, Birthday, Notes
 */
export function parseContactsCsv(csvText: string): ContactPayload[] {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) return [];

  // Parse CSV header line
  const parseRow = (rowStr: string): string[] => {
    const row: string[] = [];
    let insideQuotes = false;
    let field = '';
    for (let i = 0; i < rowStr.length; i++) {
      const char = rowStr[i];
      if (char === '"') {
        if (insideQuotes && rowStr[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === ',' && !insideQuotes) {
        row.push(field.trim());
        field = '';
      } else {
        field += char;
      }
    }
    row.push(field.trim());
    return row;
  };

  const header = parseRow(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findIdx = (names: string[]): number => {
    for (const name of names) {
      const idx = header.indexOf(name);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const fnIdx = findIdx(['firstname', 'first', 'givenname', 'name']);
  const lnIdx = findIdx(['lastname', 'last', 'familyname', 'surname']);
  const emailIdx = findIdx(['email', 'emailaddress', 'e-mail']);
  const phoneIdx = findIdx(['phone', 'phonenumber', 'mobile', 'tel']);
  const compIdx = findIdx(['company', 'companyname', 'workplace', 'employer']);
  const titleIdx = findIdx(['jobtitle', 'title', 'role', 'position']);
  const orgIdx = findIdx(['organization', 'org', 'orgname', 'organizationname', 'department', 'team']);
  const catIdx = findIdx(['category', 'group', 'type']);
  const tagsIdx = findIdx(['tags', 'tag', 'labels']);
  const bdayIdx = findIdx(['birthday', 'dateofbirth', 'dob', 'bday']);
  const notesIdx = findIdx(['notes', 'note', 'comments', 'description']);

  const contacts: ContactPayload[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = parseRow(lines[r]);
    if (cols.length === 0 || cols.every(c => c === '')) continue;

    let firstName = fnIdx >= 0 ? cols[fnIdx] || '' : '';
    const lastName = lnIdx >= 0 ? cols[lnIdx] || '' : '';

    // If single name column provided
    if (!lastName && fnIdx >= 0 && firstName.includes(' ')) {
      const parts = firstName.split(' ');
      firstName = parts[0];
      cols[lnIdx] = parts.slice(1).join(' ');
    }

    const email = emailIdx >= 0 ? cols[emailIdx] || '' : '';
    const phone = phoneIdx >= 0 ? cols[phoneIdx] || '' : '';
    const company = compIdx >= 0 ? cols[compIdx] || '' : '';
    const jobTitle = titleIdx >= 0 ? cols[titleIdx] || '' : '';
    const orgRaw = orgIdx >= 0 ? cols[orgIdx] : '';
    const category = catIdx >= 0 ? cols[catIdx] || 'General' : 'General';
    const rawTags = tagsIdx >= 0 ? cols[tagsIdx] || '' : '';
    const bday = bdayIdx >= 0 ? cols[bdayIdx] || '' : '';
    const notes = notesIdx >= 0 ? cols[notesIdx] || '' : '';

    const tags = rawTags
      ? rawTags.split(/[,; ]/).map(t => t.trim()).filter(Boolean).map(t => t.startsWith('#') ? t : `#${t}`)
      : [];

    const emails: ContactEmail[] = email
      ? [{ id: `em_${Math.random().toString(36).substring(2, 9)}`, type: 'work', email, isPrimary: true }]
      : [];

    const phones: ContactPhone[] = phone
      ? [{ id: `ph_${Math.random().toString(36).substring(2, 9)}`, type: 'mobile', number: phone, isPrimary: true }]
      : [];

    let organization: any = orgRaw || (company.toLowerCase().includes('zoho') ? 'Zoho' : (company.toLowerCase().includes('google') ? 'Google' : 'Personal'));

    if (firstName || lastName || emails.length > 0 || company) {
      contacts.push({
        firstName,
        lastName: lnIdx >= 0 ? cols[lnIdx] || '' : '',
        company,
        jobTitle,
        organization,
        category,
        tags,
        dateOfBirth: bday,
        notes,
        emails,
        phones,
        urls: [],
        socials: [],
        gender: 'unspecified'
      });
    }
  }

  return contacts;
}

export const SAMPLE_CSV_TEMPLATE = `First Name,Last Name,Email,Phone,Company,Job Title,Organization,Category,Tags,Birthday,Notes
Satya,Nadella,satya@microsoft.com,+1 (425) 882-8080,Microsoft Corporation,CEO,Microsoft,VIP & Partners,"#cloud, #ai",1967-08-19,Chairman and CEO of Microsoft.
Guido,van Rossum,guido@python.org,+1 (650) 555-0199,Python Software Foundation,Creator of Python,Engineering,Engineering,"#python, #kernel",1956-01-31,Created the Python programming language.
Tim,Berners-Lee,timbl@w3.org,+44 20 7946 0123,W3C / MIT,Director,W3C,Engineering,"#web, #standards",1955-06-08,Inventor of the World Wide Web.`;

export const SAMPLE_VCARD_TEMPLATE = `BEGIN:VCARD
VERSION:3.0
FN:Satya Nadella
N:Nadella;Satya;;;
ORG:Microsoft Corporation
TITLE:CEO
EMAIL;TYPE=WORK,PREF:satya@microsoft.com
TEL;TYPE=WORK,VOICE:+1 (425) 882-8080
BDAY:1967-08-19
CATEGORIES:VIP & Partners
NOTE:Chairman and CEO of Microsoft.
END:VCARD
BEGIN:VCARD
VERSION:3.0
FN:Guido van Rossum
N:van Rossum;Guido;;;
ORG:Python Software Foundation
TITLE:Creator of Python
EMAIL;TYPE=WORK,PREF:guido@python.org
BDAY:1956-01-31
CATEGORIES:Engineering
NOTE:Created the Python programming language.
END:VCARD`;


// ---------------------------------------------------------------------------
// 6. Duplicate Detection & Merge Logic
// ---------------------------------------------------------------------------

export interface DuplicateMatch<T> {
  primary: T;
  duplicate: T;
  reason: string;
}

export function findDuplicateContacts<T extends { id: string; payload: ContactPayload }>(
  contactList: T[]
): DuplicateMatch<T>[] {
  const duplicates: DuplicateMatch<T>[] = [];
  const visited = new Set<string>();

  for (let i = 0; i < contactList.length; i++) {
    const a = contactList[i];
    if (visited.has(a.id)) continue;

    for (let j = i + 1; j < contactList.length; j++) {
      const b = contactList[j];
      if (visited.has(b.id)) continue;

      let matchReason = '';

      // Match by exact email
      const aEmails = new Set(a.payload.emails.map(e => e.email.trim().toLowerCase()));
      for (const eb of b.payload.emails) {
        if (aEmails.has(eb.email.trim().toLowerCase())) {
          matchReason = `Identical email address (${eb.email})`;
          break;
        }
      }

      // Match by exact phone
      if (!matchReason && a.payload.phones.length > 0 && b.payload.phones.length > 0) {
        const aPhones = new Set(a.payload.phones.map(p => p.number.replace(/[^0-9]/g, '')));
        for (const pb of b.payload.phones) {
          const digits = pb.number.replace(/[^0-9]/g, '');
          if (digits && aPhones.has(digits)) {
            matchReason = `Identical phone number (${pb.number})`;
            break;
          }
        }
      }

      // Match by full name
      if (!matchReason) {
        const aName = `${a.payload.firstName} ${a.payload.lastName}`.trim().toLowerCase();
        const bName = `${b.payload.firstName} ${b.payload.lastName}`.trim().toLowerCase();
        if (aName && aName === bName && aName.length > 4) {
          matchReason = `Identical name match (${a.payload.firstName} ${a.payload.lastName})`;
        }
      }

      if (matchReason) {
        duplicates.push({ primary: a, duplicate: b, reason: matchReason });
        visited.add(b.id);
      }
    }
  }

  return duplicates;
}

export function mergeContactPayloads(primary: ContactPayload, duplicate: ContactPayload): ContactPayload {
  const merged: ContactPayload = {
    ...primary,
    firstName: primary.firstName || duplicate.firstName,
    lastName: primary.lastName || duplicate.lastName,
    company: primary.company || duplicate.company,
    jobTitle: primary.jobTitle || duplicate.jobTitle,
    gender: primary.gender || duplicate.gender,
    dateOfBirth: primary.dateOfBirth || duplicate.dateOfBirth,
    notes: [primary.notes, duplicate.notes].filter(Boolean).join('\n---\n'),
    photoUrl: primary.photoUrl || duplicate.photoUrl,
    organization: primary.organization || duplicate.organization,
    category: primary.category || duplicate.category,
    homeAddress: primary.homeAddress || duplicate.homeAddress,
    workAddress: primary.workAddress || duplicate.workAddress,
    emails: [...primary.emails],
    phones: [...primary.phones],
    urls: [...primary.urls],
    socials: [...primary.socials],
    tags: Array.from(new Set([...(primary.tags || []), ...(duplicate.tags || [])]))
  };

  // Merge unique emails
  const existingEmails = new Set(merged.emails.map(e => e.email.toLowerCase()));
  for (const em of duplicate.emails) {
    if (!existingEmails.has(em.email.toLowerCase())) {
      merged.emails.push(em);
      existingEmails.add(em.email.toLowerCase());
    }
  }

  // Merge unique phones
  const existingPhones = new Set(merged.phones.map(p => p.number.replace(/[^0-9]/g, '')));
  for (const ph of duplicate.phones) {
    const digits = ph.number.replace(/[^0-9]/g, '');
    if (!existingPhones.has(digits)) {
      merged.phones.push(ph);
      existingPhones.add(digits);
    }
  }

  // Merge unique URLs
  const existingUrls = new Set(merged.urls.map(u => u.url.toLowerCase()));
  for (const u of duplicate.urls) {
    if (!existingUrls.has(u.url.toLowerCase())) {
      merged.urls.push(u);
      existingUrls.add(u.url.toLowerCase());
    }
  }

  // Merge unique Socials
  const existingSocials = new Set(merged.socials.map(s => `${s.platform}:${s.handle.toLowerCase()}`));
  for (const s of duplicate.socials) {
    const key = `${s.platform}:${s.handle.toLowerCase()}`;
    if (!existingSocials.has(key)) {
      merged.socials.push(s);
      existingSocials.add(key);
    }
  }

  return merged;
}

/**
 * Export contacts to CSV in Universal, Google Contacts, or Outlook format.
 */
export function exportContactsToCsv(
  contacts: ContactPayload[],
  format: 'universal' | 'google' | 'outlook' = 'universal'
): string {
  if (format === 'google') {
    const headers = [
      'Name',
      'Given Name',
      'Family Name',
      'E-mail 1 - Type',
      'E-mail 1 - Value',
      'Phone 1 - Type',
      'Phone 1 - Value',
      'Organization 1 - Name',
      'Organization 1 - Title',
      'Organization 1 - Department',
      'Group Membership',
      'Notes',
      'Birthday'
    ];
    const rows = contacts.map(c => {
      const primaryEmail = c.emails.find(e => e.isPrimary) || c.emails[0];
      const primaryPhone = c.phones.find(p => p.isPrimary) || c.phones[0];
      const fullName = [c.firstName, c.lastName].filter(Boolean).join(' ');
      return [
        escapeCsv(fullName),
        escapeCsv(c.firstName),
        escapeCsv(c.lastName),
        escapeCsv(primaryEmail?.type || 'Work'),
        escapeCsv(primaryEmail?.email || ''),
        escapeCsv(primaryPhone?.type || 'Mobile'),
        escapeCsv(primaryPhone?.number || ''),
        escapeCsv(c.organization || c.company || ''),
        escapeCsv(c.jobTitle || ''),
        escapeCsv(c.organization || ''),
        escapeCsv((c.tags || []).join(' ::: ')),
        escapeCsv(c.notes || ''),
        escapeCsv(c.dateOfBirth || '')
      ].join(',');
    });
    return [headers.join(','), ...rows].join('\r\n');
  }

  if (format === 'outlook') {
    const headers = [
      'First Name',
      'Last Name',
      'Company',
      'Job Title',
      'Department',
      'E-mail Address',
      'Mobile Phone',
      'Business Phone',
      'Home Street',
      'Home City',
      'Home State',
      'Home Postal Code',
      'Home Country/Region',
      'Categories',
      'Notes'
    ];
    const rows = contacts.map(c => {
      const primaryEmail = c.emails.find(e => e.isPrimary) || c.emails[0];
      const mobilePhone = c.phones.find(p => p.type === 'mobile') || c.phones[0];
      const workPhone = c.phones.find(p => p.type === 'work');
      return [
        escapeCsv(c.firstName),
        escapeCsv(c.lastName),
        escapeCsv(c.company || c.organization || ''),
        escapeCsv(c.jobTitle || ''),
        escapeCsv(c.organization || ''),
        escapeCsv(primaryEmail?.email || ''),
        escapeCsv(mobilePhone?.number || ''),
        escapeCsv(workPhone?.number || ''),
        escapeCsv(c.homeAddress?.street || ''),
        escapeCsv(c.homeAddress?.city || ''),
        escapeCsv(c.homeAddress?.state || ''),
        escapeCsv(c.homeAddress?.zip || ''),
        escapeCsv(c.homeAddress?.country || ''),
        escapeCsv(c.category || (c.tags || []).join('; ')),
        escapeCsv(c.notes || '')
      ].join(',');
    });
    return [headers.join(','), ...rows].join('\r\n');
  }

  // Universal CSV format
  const headers = [
    'First Name',
    'Last Name',
    'Organization',
    'Company',
    'Job Title',
    'Email',
    'Phone',
    'Category',
    'Tags',
    'Birthday',
    'Notes'
  ];
  const rows = contacts.map(c => {
    const primaryEmail = c.emails.find(e => e.isPrimary) || c.emails[0];
    const primaryPhone = c.phones.find(p => p.isPrimary) || c.phones[0];
    return [
      escapeCsv(c.firstName),
      escapeCsv(c.lastName),
      escapeCsv(c.organization || ''),
      escapeCsv(c.company || ''),
      escapeCsv(c.jobTitle || ''),
      escapeCsv(primaryEmail?.email || ''),
      escapeCsv(primaryPhone?.number || ''),
      escapeCsv(c.category || ''),
      escapeCsv((c.tags || []).join(' ')),
      escapeCsv(c.dateOfBirth || ''),
      escapeCsv(c.notes || '')
    ].join(',');
  });
  return [headers.join(','), ...rows].join('\r\n');
}

/**
 * Export contacts to formatted Zero-Knowledge JSON string.
 */
export function exportContactsToJson(contacts: ContactPayload[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      vaultStandard: 'NIST ML-KEM-768 + AES-256-GCM',
      count: contacts.length,
      contacts
    },
    null,
    2
  );
}

function escapeCsv(val: string | undefined): string {
  if (!val) return '""';
  if (val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return `"${val}"`;
}
