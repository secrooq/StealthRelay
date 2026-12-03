import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  mlKem768Keygen,
  mlKem768Encapsulate,
  mlKem768Decapsulate,
  isValidMlKem768PublicKey,
  MLKEM768_PUBLIC_KEY_BYTES,
  MLKEM768_SECRET_KEY_BYTES,
  MLKEM768_CIPHERTEXT_BYTES,
  MLKEM768_SHARED_SECRET_BYTES,
  bytesToBase64,
  base64ToBytes,
} from '@/lib/pqcCrypto';
import {
  splitSecretGF256,
  combineSecretGF256,
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  getOrInitSovereignProductKey,
} from '@/lib/shamirCrypto';

import {
  deriveUserDek,
  encryptWithDek,
  decryptWithDek,
  generateRelayPqcEnvelopeWithSecret,
  decapsulateRelayPqcEnvelope,
  shardRelayDekGF256,
  reconstructRelayDekGF256,
} from '@/lib/relayCrypto';

import {
  generateSecretKey,
  encryptClientPayload,
  decryptClientPayload,
  generateVanishPqcEnvelopeWithSecret,
  decapsulateVanishPqcEnvelope,
  splitVanishSecretKeyGF256,
  combineVanishSecretKeyGF256,
} from '@/lib/secretCrypto';

import {
  encryptPassItem,
  decryptPassItem,
  importMasterKey,
  deriveBlindSearchToken,
  generatePassPqcEnvelopeWithSecret,
  decapsulatePassPqcEnvelope,
  splitPassMasterKeyGF256,
  combinePassMasterKeyGF256,
} from '@/lib/passCrypto';

import {
  encryptNotePayload,
  decryptNotePayload,
  importRawMasterKey,
  deriveNoteBlindSearchToken,
  encryptWithNotePassword,
  decryptWithNotePassword,
  generateNotesPqcEnvelopeWithSecret,
  decapsulateNotesPqcEnvelope,
  splitNotesMasterKeyGF256,
  combineNotesMasterKeyGF256,
} from '@/lib/notesCrypto';

import {
  generateCalendarKey,
  exportRawKey as exportCalendarRawKey,
  encryptEvent,
  decryptEvent,
  generateHybridKeyPair as generateCalendarHybridKeyPair,
  encryptCalendarKeyForAttendee,
  decryptCalendarKeyForAttendee,
  splitCalendarKeyGF256,
  combineCalendarKeyGF256,
} from '@/lib/calendarCrypto';

import {
  generateContactsKey,
  exportRawKey as exportContactsRawKey,
  deriveContactBlindSearchToken,
  encryptContact,
  decryptContact,
  generateHybridKeyPair as generateContactsHybridKeyPair,
  encryptContactsKeyForRecipient,
  decryptContactsKeyForRecipient,
  splitContactsKeyGF256,
  combineContactsKeyGF256,
} from '@/lib/contactsCrypto';

import {
  generateBookingsMasterKey,
  exportRawKey as exportBookingsRawKey,
  encryptPayload,
  decryptPayload,
  generateBookingsPqcKeyPair,
  encapsulatePostQuantumKey,
  decapsulatePostQuantumKey,
  splitBookingsKeyGF256,
  combineBookingsKeyGF256,
} from '@/lib/bookingsCrypto';

import {
  generateHybridMlsKeypair,
  encapsulateMlsSecret,
  decapsulateMlsSecret,
  splitMeetingSecretGF256,
  combineMeetingSecretGF256,
  initMlsGroup,
  sframeEncryptPayload,
  sframeDecryptPayload,
} from '@/lib/meetingCrypto';

import {
  generateSovereignChatKey,
  reconstructSovereignChatKey,
  encryptChatMessage,
  decryptChatMessage,
  generateChatPqcKeypair,
  encapsulateChatRoomKeyPqc,
  decapsulateChatRoomKeyPqc,
} from '@/lib/chatCrypto';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';

import {
  deriveCrmMasterKey,
  computeCrmHmac,
  encryptCrmData,
  decryptCrmData,
  generateCrmPqcEnvelopeWithSecret,
  decapsulateCrmPqcEnvelope,
  splitCrmKeyGF256,
  reconstructCrmKeyGF256,
} from '@/lib/crmCrypto';

import {
  encryptSignEnvelope,
  decryptSignEnvelope,
  hashEnvelopePassword,
  verifyEnvelopePassword,
  generateSignPqcEnvelopeWithSecret,
  decapsulateSignEnvelopePqc,
  shardSignEnvelopeKeyGF256,
  reconstructSignEnvelopeKeyGF256,
} from '@/lib/signCrypto';

function randomAesKeyB64(): string {
  return bytesToBase64(crypto.randomBytes(32));
}

describe('All 13 StealthRelay Products: NIST FIPS 203 ML-KEM-768 + GF(2^8) Shamir + AES-256-GCM', () => {
  beforeEach(() => {
    const createMemoryStorage = (): Storage => {
      const store = new Map<string, string>();
      return {
        get length() { return store.size; },
        clear: () => store.clear(),
        getItem: (k: string) => store.get(k) ?? null,
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => { store.delete(k); },
        setItem: (k: string, v: string) => { store.set(k, v); },
      };
    };

    const sessionMock = createMemoryStorage();
    const localMock = createMemoryStorage();
    (globalThis as any).window = {
      crypto: globalThis.crypto,
      sessionStorage: sessionMock,
      localStorage: localMock,
    };
  });

  it('Core NIST FIPS 203 ML-KEM-768 enforces exact key/ct sizes, decapsulation agreement, and implicit rejection on tamper', () => {
    const { publicKey, secretKey } = mlKem768Keygen();
    expect(publicKey.length).toBe(MLKEM768_PUBLIC_KEY_BYTES);
    expect(secretKey.length).toBe(MLKEM768_SECRET_KEY_BYTES);
    expect(isValidMlKem768PublicKey(publicKey)).toBe(true);

    const { ciphertext, sharedSecret } = mlKem768Encapsulate(publicKey);
    expect(ciphertext.length).toBe(MLKEM768_CIPHERTEXT_BYTES);
    expect(sharedSecret.length).toBe(MLKEM768_SHARED_SECRET_BYTES);

    const recovered = mlKem768Decapsulate(secretKey, ciphertext);
    expect(Buffer.from(recovered).equals(Buffer.from(sharedSecret))).toBe(true);

    // Tamper 1 bit of ciphertext -> FIPS 203 implicit rejection returns different pseudorandom key K_bar != sharedSecret
    const tamperedCt = new Uint8Array(ciphertext);
    tamperedCt[0] ^= 0x01;
    const rejectedSecret = mlKem768Decapsulate(secretKey, tamperedCt);
    expect(Buffer.from(rejectedSecret).equals(Buffer.from(sharedSecret))).toBe(false);
  });

  it('01. Stealth Relay: AES-256-GCM + GF(2^8) DEK Shamir + ML-KEM-768', async () => {
    const dek = deriveUserDek('user-relay-1');
    const enc = encryptWithDek('ceo@confidential.example', dek);
    expect(decryptWithDek(enc, dek)).toBe('ceo@confidential.example');

    const sharded = await shardRelayDekGF256(dek, 2, 3);
    const recoveredDek = await reconstructRelayDekGF256([sharded.shares[0], sharded.shares[2]]);
    expect(recoveredDek.equals(dek)).toBe(true);

    const { envelope, sharedSecret, secretKey } = generateRelayPqcEnvelopeWithSecret();
    const decap = decapsulateRelayPqcEnvelope(envelope, secretKey!);
    expect(Buffer.from(decap).equals(Buffer.from(sharedSecret))).toBe(true);
    expect(() =>
      decapsulateRelayPqcEnvelope(
        { ...envelope, sharedSecretHash: 'tampered' },
        secretKey!
      )
    ).toThrow();
  });

  it('02. Stealth Vanish: AES-256-GCM (600k PBKDF2) + GF(2^8) Shamir + ML-KEM-768', async () => {
    const { key, keyBase64url } = await generateSecretKey();
    const bundle = await encryptClientPayload('Top-secret Vanish note', key, 'passphrase-99');
    const decrypted = await decryptClientPayload(
      bundle.ciphertextBase64,
      bundle.ivBase64,
      key,
      'passphrase-99',
      bundle.saltBase64
    );
    expect(new TextDecoder().decode(decrypted)).toBe('Top-secret Vanish note');

    const sharded = await splitVanishSecretKeyGF256(keyBase64url, 2, 3);
    const recoveredKey = await combineVanishSecretKeyGF256([sharded.shares[1], sharded.shares[2]]);
    expect(recoveredKey).toBe(keyBase64url);

    const { envelope, sharedSecret, secretKey } = await generateVanishPqcEnvelopeWithSecret();
    const decap = decapsulateVanishPqcEnvelope(envelope, secretKey!);
    expect(Buffer.from(decap).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('03. Stealth Vault: GF(2^8) CSPRNG Sovereign Init (no zero-key) + AES-256-GCM + ML-KEM-768', async () => {
    const init = await getOrInitSovereignProductKey('vault');
    expect(init).not.toBeNull();
    expect(init!.keyBase64).not.toBe('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
    expect(base64ToBytes(init!.keyBase64).length).toBe(32);

    const sharded = await splitKeyBase64GF256(init!.keyBase64, 2, 3);
    const recovered = await combineKeyBase64GF256([sharded.shares[0], sharded.shares[1]]);
    expect(recovered).toBe(init!.keyBase64);

    // Confirm real AES-256-GCM + ML-KEM-768 operate on Vault key material
    const aesKey = await crypto.subtle.importKey(
      'raw',
      base64ToBytes(init!.keyBase64) as BufferSource,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    const iv = crypto.randomBytes(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, Buffer.from('vault-doc'));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ct);
    expect(Buffer.from(pt).toString('utf8')).toBe('vault-doc');

    const kp = mlKem768Keygen();
    const { ciphertext, sharedSecret } = mlKem768Encapsulate(kp.publicKey);
    expect(Buffer.from(mlKem768Decapsulate(kp.secretKey, ciphertext)).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('04. Stealth Pass: AES-256-GCM + User-Bound Blind Index + GF(2^8) Shamir + ML-KEM-768', async () => {
    const keyB64A = randomAesKeyB64();
    const keyB64B = randomAesKeyB64();
    const keyA = await importMasterKey(keyB64A);
    const keyB = await importMasterKey(keyB64B);

    const enc = await encryptPassItem({ site: 'bank.example', secret: 'hunter2' }, keyA);
    const dec = await decryptPassItem(enc.ciphertextBase64, enc.ivBase64, keyA);
    expect(dec.secret).toBe('hunter2');

    const tokenA = await deriveBlindSearchToken('bank', keyA);
    const tokenB = await deriveBlindSearchToken('bank', keyB);
    expect(tokenA).not.toBe(tokenB);

    const sharded = await splitPassMasterKeyGF256(keyB64A, 2, 3);
    const recovered = await combinePassMasterKeyGF256([sharded.shares[0], sharded.shares[2]]);
    expect(recovered).toBe(keyB64A);

    const { envelope, sharedSecret, secretKey } = await generatePassPqcEnvelopeWithSecret();
    expect(Buffer.from(decapsulatePassPqcEnvelope(envelope, secretKey!)).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('05 & 06. Stealth Notes & Stealth Tasks: AES-256-GCM (600k PBKDF2) + GF(2^8) + ML-KEM-768', async () => {
    const keyB64 = randomAesKeyB64();
    const otherKeyB64 = randomAesKeyB64();
    const key = await importRawMasterKey(keyB64);
    const otherKey = await importRawMasterKey(otherKeyB64);

    const noteEnc = await encryptNotePayload(
      {
        title: 'Board Resolution',
        content: 'Confidential Task + Note Body',
        checklist: [{ id: 't1', text: 'Complete PQ audit', done: true }],
      },
      key
    );
    const noteDec = await decryptNotePayload(noteEnc.ciphertextBase64, noteEnc.ivBase64, key);
    expect(noteDec.checklist?.[0].text).toBe('Complete PQ audit');

    const tok1 = await deriveNoteBlindSearchToken('board', key);
    const tok2 = await deriveNoteBlindSearchToken('board', otherKey);
    expect(tok1).not.toBe(tok2);

    const pwdEnc = await encryptWithNotePassword('Locked task note', 'S3cure!Pass');
    expect(await decryptWithNotePassword(pwdEnc.encryptedContent, 'S3cure!Pass', pwdEnc.salt, pwdEnc.iv)).toBe('Locked task note');

    const sharded = await splitNotesMasterKeyGF256(keyB64, 2, 3);
    expect(await combineNotesMasterKeyGF256([sharded.shares[0], sharded.shares[1]])).toBe(keyB64);

    const { envelope, sharedSecret, secretKey } = await generateNotesPqcEnvelopeWithSecret();
    expect(Buffer.from(decapsulateNotesPqcEnvelope(envelope, secretKey!)).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('07. Stealth Calendar: AES-256-GCM + Hybrid ECDH P-256 & ML-KEM-768 Roundtrip + GF(2^8) Shamir', async () => {
    const calKey = await generateCalendarKey();
    const calKeyB64 = await exportCalendarRawKey(calKey);

    const encEv = await encryptEvent({ title: 'Executive Review', startIso: '2026-12-01T10:00Z', endIso: '2026-12-01T11:00Z' } as any, calKey);
    const decEv = await decryptEvent(encEv.ciphertextBase64, encEv.ivBase64, calKey);
    expect(decEv.title).toBe('Executive Review');

    const kp = await generateCalendarHybridKeyPair();
    expect(base64ToBytes(kp.pqcPublicKeyBase64).length).toBe(1184);
    expect(base64ToBytes(kp.pqcPrivateKeyBase64).length).toBe(2400);

    const env = await encryptCalendarKeyForAttendee(calKey, {
      classicalPub: kp.classicalPublicKeyBase64,
      pqcPub: kp.pqcPublicKeyBase64,
    });
    expect(base64ToBytes(env.pqcCiphertextBase64).length).toBe(1088);

    const unwrappedCalKey = await decryptCalendarKeyForAttendee(env, {
      classicalPrivateKeyBase64: kp.classicalPrivateKeyBase64,
      pqcPrivateKeyBase64: kp.pqcPrivateKeyBase64,
    });
    expect(await exportCalendarRawKey(unwrappedCalKey)).toBe(calKeyB64);

    const sharded = await splitCalendarKeyGF256(calKeyB64, 2, 3);
    expect(await combineCalendarKeyGF256([sharded.shares[1], sharded.shares[2]])).toBe(calKeyB64);
  });

  it('08. Stealth Contacts: AES-256-GCM + Hybrid ECDH P-256 & ML-KEM-768 Roundtrip + GF(2^8) Shamir', async () => {
    const contactsKey = await generateContactsKey();
    const otherKey = await generateContactsKey();
    const contactsKeyB64 = await exportContactsRawKey(contactsKey);

    const enc = await encryptContact({ firstName: 'Ada', lastName: 'Lovelace', emails: [] } as any, contactsKey);
    const dec = await decryptContact(enc.ciphertextBase64, enc.ivBase64, contactsKey);
    expect(dec.firstName).toBe('Ada');

    const t1 = await deriveContactBlindSearchToken('lovelace', contactsKey);
    const t2 = await deriveContactBlindSearchToken('lovelace', otherKey);
    expect(t1).not.toBe(t2);

    const kp = await generateContactsHybridKeyPair();
    const env = await encryptContactsKeyForRecipient(contactsKey, {
      classicalPub: kp.classicalPublicKeyBase64,
      pqcPub: kp.pqcPublicKeyBase64,
    });
    const unwrapped = await decryptContactsKeyForRecipient(env, {
      classicalPrivateKeyBase64: kp.classicalPrivateKeyBase64,
      pqcPrivateKeyBase64: kp.pqcPrivateKeyBase64,
    });
    expect(await exportContactsRawKey(unwrapped)).toBe(contactsKeyB64);

    const sharded = await splitContactsKeyGF256(contactsKeyB64, 2, 3);
    expect(await combineContactsKeyGF256([sharded.shares[0], sharded.shares[2]])).toBe(contactsKeyB64);
  });

  it('09. Stealth Bookings: AES-256-GCM + ML-KEM-768 Wrap/Unwrap + GF(2^8) Shamir', async () => {
    const key = await generateBookingsMasterKey();
    const keyB64 = await exportBookingsRawKey(key);

    const enc = await encryptPayload({ guestName: 'Alice' }, ['alice'], key);
    const dec = await decryptPayload<{ guestName: string }>(enc.ciphertextBase64, enc.ivBase64, key);
    expect(dec.guestName).toBe('Alice');

    const kp = generateBookingsPqcKeyPair();
    const env = await encapsulatePostQuantumKey(kp.publicKeyBase64, key);
    const unwrapped = await decapsulatePostQuantumKey(env, kp.secretKeyBase64);
    expect(await exportBookingsRawKey(unwrapped)).toBe(keyB64);

    const sharded = await splitBookingsKeyGF256(keyB64, 2, 3);
    expect(await combineBookingsKeyGF256([sharded.shares[0], sharded.shares[1]])).toBe(keyB64);
  });

  it('10. Stealth Meeting: SFrame AES-256-GCM + Hybrid ECDH P-256 & ML-KEM-768 MLS + GF(2^8) Shamir', async () => {
    const hostKp = await generateHybridMlsKeypair();
    const senderEnc = await encapsulateMlsSecret(hostKp.classicPublicB64, hostKp.mlKemPublicB64);
    const hostDecap = await decapsulateMlsSecret(
      hostKp.classicPrivateB64,
      hostKp.mlKemPrivateB64,
      senderEnc.classicCiphertextB64,
      senderEnc.mlKemCiphertextB64
    );
    expect(hostDecap).toBe(senderEnc.sharedSecretBase64);

    const mls = await initMlsGroup('room-1', 'host-1', hostKp.mlDsaIdentityB64);
    const framePlain = new Uint8Array([10, 20, 30, 40]);
    const encFrame = await sframeEncryptPayload(framePlain, mls.sharedGroupSecretB64, 1);
    const decFrame = await sframeDecryptPayload(encFrame, mls.sharedGroupSecretB64);
    expect(Array.from(decFrame)).toEqual([10, 20, 30, 40]);

    const sharded = await splitMeetingSecretGF256(mls.sharedGroupSecretB64, 2, 3);
    expect(await combineMeetingSecretGF256([sharded.shares[0], sharded.shares[2]])).toBe(mls.sharedGroupSecretB64);
  });

  it('11. Stealth Chat: AES-256-GCM + GF(2^8) 2-of-3 Shard Isolation + ML-KEM-768 Key Wrap', async () => {
    const chat = await generateSovereignChatKey(true);
    const shards = chat.shards!;
    const encMsg = await encryptChatMessage('Zero-knowledge message', chat.masterKeyB64);
    expect(await decryptChatMessage(encMsg.ciphertextB64, encMsg.ivB64, chat.masterKeyB64)).toBe('Zero-knowledge message');

    const rebuilt = await reconstructSovereignChatKey([shards.shardR2, shards.shardDevice]);
    expect(rebuilt).toBe(chat.masterKeyB64);

    const pqcKp = generateChatPqcKeypair();
    const wrapped = await encapsulateChatRoomKeyPqc(chat.masterKeyB64, pqcKp.mlKemPublicB64);
    const unwrapped = await decapsulateChatRoomKeyPqc(wrapped, pqcKp.mlKemPrivateB64);
    expect(unwrapped).toBe(chat.masterKeyB64);

    // Enforce single-node shard isolation in EphemeralChatDO
    const roomId = `isolated-room-${Date.now()}`;
    EphemeralChatDO.storeShard(roomId, 'R2_EU', shards.shardR2);
    expect(() =>
      EphemeralChatDO.storeShard(roomId, 'B2_EU', shards.shardB2)
    ).toThrow(/SECURITY VIOLATION/);
    EphemeralChatDO.purgeRoom(roomId);
  });

  it('12. Stealth CRM: AES-256-GCM + PBKDF2-600k + ML-KEM-768 + GF(2^8) Shamir', async () => {
    const pass = randomAesKeyB64();
    const key = await deriveCrmMasterKey(pass);
    const enc = await encryptCrmData('M&A Deal Term Sheet', key);
    expect(await decryptCrmData(enc.ciphertextB64, enc.ivB64, key)).toBe('M&A Deal Term Sheet');

    const hmac1 = await computeCrmHmac('acme');
    const hmac2 = await computeCrmHmac('acme', pass);
    expect(hmac1).not.toBe(hmac2);

    const sharded = await splitCrmKeyGF256(pass, 2, 3);
    expect(await reconstructCrmKeyGF256([sharded.shares[1], sharded.shares[2]])).toBe(pass);

    const { envelope, sharedSecret, secretKey } = generateCrmPqcEnvelopeWithSecret();
    expect(Buffer.from(decapsulateCrmPqcEnvelope(envelope, secretKey!)).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('13. Stealth Sign: AES-256-GCM Payload + PBKDF2-600k Password + GF(2^8) Shamir + ML-KEM-768', async () => {
    const keyB64 = randomAesKeyB64();
    const payload = JSON.stringify({ id: 'env-1', title: 'NDA Contract', body: 'Signed agreement' });
    const enc = await encryptSignEnvelope(payload, keyB64);
    expect(await decryptSignEnvelope(enc.ciphertextB64, enc.ivB64, keyB64)).toBe(payload);

    // Tamper check on AES-GCM
    const badCtBytes = base64ToBytes(enc.ciphertextB64);
    badCtBytes[0] ^= 0xff;
    await expect(decryptSignEnvelope(bytesToBase64(badCtBytes), enc.ivB64, keyB64)).rejects.toThrow();

    const { hashB64, saltB64 } = await hashEnvelopePassword('SignSecret!42');
    expect(await verifyEnvelopePassword('SignSecret!42', saltB64, hashB64)).toBe(true);
    expect(await verifyEnvelopePassword('WrongPass', saltB64, hashB64)).toBe(false);

    const sharded = await shardSignEnvelopeKeyGF256(keyB64, 2, 3);
    expect(await reconstructSignEnvelopeKeyGF256([sharded.shares[0], sharded.shares[2]])).toBe(keyB64);

    const { envelope, sharedSecret, secretKey } = generateSignPqcEnvelopeWithSecret();
    expect(Buffer.from(decapsulateSignEnvelopePqc(envelope, secretKey!)).equals(Buffer.from(sharedSecret))).toBe(true);
  });

  it('Source code scan confirms zero hardcoded all-zero fallback encryption keys in src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(srcRoot);

    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=')) {
        // Only check assignments/fallbacks; none should assign this sentinel as a fallback key
        for (const line of content.split('\n')) {
          if (
            line.includes('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=') &&
            !line.includes('!==') &&
            !line.includes('===')
          ) {
            violations.push(`${file}: ${line.trim()}`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
