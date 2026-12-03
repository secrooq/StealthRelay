import { describe, it, expect } from 'vitest';
import { argon2id } from '@noble/hashes/argon2.js';
import * as bip39 from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

describe('Vault Zero-Knowledge Cryptography', () => {
  // 1. BIP39 24-word mnemonic generation with 256-bit entropy
  it('generates a valid 24-word BIP39 mnemonic using 256-bit entropy', () => {
    const entropy = new Uint8Array(32); // 256 bits
    crypto.getRandomValues(entropy);
    const mnemonic = bip39.entropyToMnemonic(entropy, wordlist);
    const words = mnemonic.split(' ');

    expect(words.length).toBe(24);
    expect(bip39.validateMnemonic(mnemonic, wordlist)).toBe(true);
  });

  // 2. Key Hierarchy: KEK from Argon2id wraps DEK, KEK2 wraps same DEK
  it('derives KEK and KEK2 via Argon2id to wrap and unwrap a 256-bit DEK', async () => {
    const masterPassword = 'SuperSecretVaultMasterKey123!';
    const entropy = new Uint8Array(32);
    crypto.getRandomValues(entropy);
    const recoveryPhrase = bip39.entropyToMnemonic(entropy, wordlist);

    const salt1 = crypto.getRandomValues(new Uint8Array(16));
    const salt2 = crypto.getRandomValues(new Uint8Array(16));

    // Derive KEK from Master Password using Argon2id (fast test params)
    const kekBytes = argon2id(masterPassword, salt1, { m: 512, t: 1, p: 1, dkLen: 32 });
    const kekKey = await crypto.subtle.importKey('raw', kekBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    // Derive KEK2 from Recovery Phrase using Argon2id
    const kek2Bytes = argon2id(recoveryPhrase.trim().toLowerCase(), salt2, { m: 512, t: 1, p: 1, dkLen: 32 });
    const kek2Key = await crypto.subtle.importKey('raw', kek2Bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    // Client-side random 256-bit DEK
    const rawDEK = crypto.getRandomValues(new Uint8Array(32));

    // Wrap DEK with KEK
    const ivPwd = crypto.getRandomValues(new Uint8Array(12));
    const wrappedDEKPwd = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivPwd }, kekKey, rawDEK);

    // Wrap same DEK with KEK2
    const ivRec = crypto.getRandomValues(new Uint8Array(12));
    const wrappedDEKRec = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivRec }, kek2Key, rawDEK);

    // Test 1: Unwrap with Master Password KEK
    const unwrappedDEK1 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivPwd }, kekKey, wrappedDEKPwd);
    expect(new Uint8Array(unwrappedDEK1)).toEqual(rawDEK);

    // Test 2: Unwrap with Recovery Phrase KEK2
    const unwrappedDEK2 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivRec }, kek2Key, wrappedDEKRec);
    expect(new Uint8Array(unwrappedDEK2)).toEqual(rawDEK);

    // Test 3: Wrong credentials must fail
    const wrongKekBytes = argon2id('WrongPassword', salt1, { m: 512, t: 1, p: 1, dkLen: 32 });
    const wrongKekKey = await crypto.subtle.importKey('raw', wrongKekBytes, { name: 'AES-GCM' }, false, ['decrypt']);
    await expect(
      crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivPwd }, wrongKekKey, wrappedDEKPwd)
    ).rejects.toThrow();
  });

  // 3. 5MB Chunking, AES-256-GCM encryption with random IV and SHA-256 integrity
  it('splits a file into 5MB chunks, encrypts each with DEK, computes SHA-256, and reassembles perfectly', async () => {
    const rawDEK = crypto.getRandomValues(new Uint8Array(32));
    const dekKey = await crypto.subtle.importKey('raw', rawDEK, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    // Create a 6MB test file payload (spans 2 chunks: 5MB + 1MB)
    const totalSize = 6 * 1024 * 1024;
    const testFileBuffer = new Uint8Array(totalSize);
    for (let i = 0; i < totalSize; i += 4096) {
      testFileBuffer[i] = (i / 4096) % 256;
    }

    const CHUNK_SIZE = 5 * 1024 * 1024;
    const totalChunks = Math.ceil(totalSize / CHUNK_SIZE);
    expect(totalChunks).toBe(2);

    // Encrypt each chunk
    const encryptedChunks: Array<{ index: number; buffer: ArrayBuffer; iv: Uint8Array; hash: string }> = [];
    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, totalSize);
      const slice = testFileBuffer.slice(start, end);

      const chunkIv = crypto.getRandomValues(new Uint8Array(12));
      const encBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: chunkIv }, dekKey, slice);

      // Compute SHA-256 hash of encrypted chunk
      const hashBuffer = await crypto.subtle.digest('SHA-256', encBuffer);
      const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

      encryptedChunks.push({
        index: i,
        buffer: encBuffer,
        iv: chunkIv,
        hash: hashHex
      });
    }

    // Decrypt and verify integrity
    const decryptedParts: ArrayBuffer[] = [];
    for (const chunk of encryptedChunks) {
      // Verify SHA-256 integrity
      const checkHashBuffer = await crypto.subtle.digest('SHA-256', chunk.buffer);
      const checkHashHex = Array.from(new Uint8Array(checkHashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
      expect(checkHashHex).toBe(chunk.hash);

      const decPart = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: chunk.iv.buffer as ArrayBuffer }, dekKey, chunk.buffer);
      decryptedParts.push(decPart);
    }

    // Reassemble
    const reassembled = new Uint8Array(totalSize);
    let offset = 0;
    for (const part of decryptedParts) {
      reassembled.set(new Uint8Array(part), offset);
      offset += part.byteLength;
    }

    expect(reassembled).toEqual(testFileBuffer);
  }, 60000);

  // 4. SHA-256 Integrity check detects tampering
  it('detects corrupted or tampered chunks via SHA-256 integrity verification', async () => {
    const rawDEK = crypto.getRandomValues(new Uint8Array(32));
    const dekKey = await crypto.subtle.importKey('raw', rawDEK, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    const originalData = new TextEncoder().encode('Confidential financial audit document');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dekKey, originalData);

    const hashBuffer = await crypto.subtle.digest('SHA-256', encBuffer);
    const validHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Tamper with one byte in the encrypted chunk
    const tampered = new Uint8Array(encBuffer);
    tampered[0] ^= 0xff;

    const tamperedHashBuffer = await crypto.subtle.digest('SHA-256', tampered.buffer);
    const tamperedHash = Array.from(new Uint8Array(tamperedHashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Tampered hash MUST NOT match valid hash
    expect(tamperedHash).not.toBe(validHash);
  });

  // 5. Encrypted Metadata with DEK
  it('encrypts and decrypts file metadata directly with DEK', async () => {
    const rawDEK = crypto.getRandomValues(new Uint8Array(32));
    const dekKey = await crypto.subtle.importKey('raw', rawDEK, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    const meta = {
      fileName: 'tax_return_2026.pdf',
      fileSize: 4502391,
      fileType: 'application/pdf',
      totalChunks: 1,
      chunkHashes: ['a3f89b...']
    };

    const metaIv = crypto.getRandomValues(new Uint8Array(12));
    const encMetaBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: metaIv },
      dekKey,
      new TextEncoder().encode(JSON.stringify(meta))
    );

    const decMetaBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: metaIv },
      dekKey,
      encMetaBuffer
    );

    const decryptedMeta = JSON.parse(new TextDecoder().decode(decMetaBuffer));
    expect(decryptedMeta).toEqual(meta);
  });
});
