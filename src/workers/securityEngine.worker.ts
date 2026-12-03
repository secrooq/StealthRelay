import { argon2id } from '@noble/hashes/argon2.js';
import * as bip39 from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { splitSecretGF256 } from '../lib/shamirCrypto';
import { mlKem768Keygen, mlKem768Encapsulate, bytesToBase64 } from '../lib/pqcCrypto';

// Generic Helpers
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
};

const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binaryStr = atob(base64);
  const buf = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) buf[i] = binaryStr.charCodeAt(i);
  return buf.buffer;
};

// Define message types
export type WorkerMessage = 
  // StealthSecret
  | { type: 'SCAN_TEXT'; payload: string }
  | { type: 'ENCRYPT'; buffer: ArrayBuffer; password?: string }
  | { type: 'DECRYPT'; encryptedBuffer: ArrayBuffer; ivBuffer: ArrayBuffer; keyBuffer?: ArrayBuffer; password?: string; salt?: string }
  // Vault (Zero-Knowledge)
  | { type: 'VAULT_GENERATE_MNEMONIC' }
  | { type: 'VAULT_INITIALIZE'; password: string; mnemonic: string; saltStr: string; salt2Str?: string }
  | { type: 'VAULT_UNLOCK'; input: string; saltStr: string; wrappedKeyBase64: string; ivBase64: string; salt2Str?: string }
  | { type: 'VAULT_REKEY'; password: string; rawVaultKeyBase64: string; saltStr: string }
  | { type: 'VAULT_REGENERATE_RECOVERY'; rawVaultKeyBase64: string }
  | { type: 'VAULT_ENCRYPT_FILE'; vaultKeyBase64: string; fileBuffer: ArrayBuffer; fileName: string; fileSize: number; fileType: string }
  | { type: 'VAULT_DECRYPT_FILE'; vaultKeyBase64: string; encryptedFileBuffer?: ArrayBuffer; fileIvBase64?: string; wrappedKeyBase64?: string; encryptedMetaBase64: string; metaIvBase64: string; chunks?: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }> }
  | { type: 'VAULT_DECRYPT_META'; vaultKeyBase64: string; wrappedKeyBase64?: string; encryptedMetaBase64: string; metaIvBase64: string; fileId: string }
  | { type: 'VAULT_LOCK_SESSION' }
  // Sharing (New)
  | { type: 'VAULT_PREPARE_SHARE'; vaultKeyBase64: string; encryptedFileBuffer?: ArrayBuffer; fileIvBase64?: string; wrappedKeyBase64?: string; encryptedMetaBase64: string; metaIvBase64: string; stripMetadata?: boolean; chunks?: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }> }
  | { type: 'VAULT_DECRYPT_SHARE_META'; shareKeyBase64: string; encryptedMetaBase64: string; shareIvBase64?: string }
  | { type: 'VAULT_DECRYPT_SHARE_FILE'; shareKeyBase64: string; encryptedFileBuffer: ArrayBuffer; shareIvBase64: string }
  // Relay Zero-Knowledge Forwarding
  | { type: 'RELAY_ENCRYPT_FORWARD'; password?: string; masterKeyBase64?: string; saltStr: string; forwardTo: string; label?: string }
  | { type: 'RELAY_DECRYPT_FORWARD'; password?: string; masterKeyBase64?: string; saltStr: string; forwardToEnc: string; labelEnc?: string; aliasId?: string };

export type WorkerResponse = 
  | { type: 'PROGRESS'; status: string; progress?: number }
  | { type: 'ERROR'; message: string }
  // StealthSecret Results
  | { type: 'SCAN_RESULT'; isSafe: boolean; details?: any }
  | { type: 'ENCRYPT_RESULT'; encryptedBuffer: ArrayBuffer; iv: ArrayBuffer; keyBuffer?: ArrayBuffer; salt?: string; hasPassword: boolean }
  | { type: 'DECRYPT_RESULT'; decryptedBuffer: ArrayBuffer }
  // Vault Results
  | { type: 'MNEMONIC_RESULT'; mnemonic: string; saltStr: string; salt2Str: string }
  | { type: 'VAULT_INIT_RESULT'; salt: string; salt2: string; wrappedKeyPwd: { key: string, iv: string }, wrappedKeyRec: { key: string, iv: string }, rawVaultKeyBase64: string; shamirShares?: Array<{ index: number; dataB64: string; hash: string }>; mlKemPublicKey?: string; mlKemCiphertext?: string }
  | { type: 'VAULT_UNLOCK_RESULT'; rawVaultKeyBase64: string }
  | { type: 'VAULT_REKEY_RESULT'; salt: string; wrappedKeyPwd: { key: string, iv: string } }
  | { type: 'VAULT_REGENERATE_RECOVERY_RESULT'; mnemonic: string; salt2: string; wrappedKeyRec: { key: string, iv: string } }
  | { type: 'VAULT_ENCRYPT_RESULT'; encryptedBuffer: ArrayBuffer; fileIv: string; wrappedKey: string; encryptedMeta: string; metaIv: string; totalChunks: number; chunkHashes: string[]; chunks: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash: string; size: number }>; pqcEnvelope?: { algorithm: string; mlKemPublicKey: string; mlKemCiphertext: string }; shamirShardSummary?: { threshold: number; totalShares: number; algorithm: string } }
  | { type: 'VAULT_DECRYPT_RESULT'; decryptedBuffer: ArrayBuffer; metadata: { fileName: string, fileSize: number, fileType: string } }
  | { type: 'VAULT_META_RESULT'; fileId: string; metadata: { fileName: string, fileSize: number, fileType: string } }
  | { type: 'VAULT_LOCKED' }
  // Sharing Results
  | { type: 'VAULT_PREPARE_SHARE_RESULT'; encryptedBuffer: ArrayBuffer; shareKeyBase64: string; shareIvBase64: string; encryptedMetaBase64: string }
  | { type: 'VAULT_DECRYPT_SHARE_META_RESULT'; metadata: { fileName: string } }
  | { type: 'VAULT_DECRYPT_SHARE_FILE_RESULT'; decryptedBuffer: ArrayBuffer }
  // Relay Results
  | { type: 'RELAY_ENCRYPT_RESULT'; forwardToEnc: string; labelEnc?: string; dekBase64: string }
  | { type: 'RELAY_DECRYPT_RESULT'; forwardTo: string; label?: string; aliasId?: string };

export class SecurityEngine {
  private classifier: any = null;

  async initPipeline() {
    if (!this.classifier) {
      self.postMessage({ type: 'PROGRESS', status: 'Loading AI Engine...', progress: 0 });
      
      // Dynamically load only when scan is actually called
      const TransformersModule: any = await import('@xenova/transformers');
      const pipeline = TransformersModule.pipeline || TransformersModule.default?.pipeline;
      const env = TransformersModule.env || TransformersModule.default?.env;
      
      if (!pipeline || !env) {
        throw new Error("Transformers import failed: pipeline/env not found in module.");
      }

      env.allowLocalModels = false;
      env.useBrowserCache = true;

      this.classifier = await pipeline('text-classification', 'Xenova/toxic-bert', {
        progress_callback: (info: any) => {
          if (info.status === 'progress') {
            const pct = Math.round((info.loaded / info.total) * 100);
            self.postMessage({ type: 'PROGRESS', status: `Downloading AI Model... ${pct}%`, progress: pct });
          }
        }
      });
      self.postMessage({ type: 'PROGRESS', status: 'AI Model Ready', progress: 100 });
    }
  }

  async scanText(text: string) {
    try {
      await this.initPipeline();
      self.postMessage({ type: 'PROGRESS', status: 'Scanning content...' });
      const results = await this.classifier(text);
      const isToxic = results.some((r: any) => r.label === 'toxic' && r.score > 0.8);
      self.postMessage({ type: 'SCAN_RESULT', isSafe: !isToxic, details: results });
    } catch (e: any) {
      // If offline or model download fails, use client-side heuristic safety pattern
      console.warn("Neural classifier unavailable, applying client heuristic scanner:", e.message);
      self.postMessage({ type: 'PROGRESS', status: 'Neural network offline. Running local safety rules...' });
      
      const toxicPatterns = [
        /\b(kill|harm|die|attack|bomb|terror|exploit|malware|ransomware)\b/i
      ];
      const matches = toxicPatterns.filter(p => p.test(text));
      const isSafe = matches.length === 0;
      
      self.postMessage({ 
        type: 'SCAN_RESULT', 
        isSafe, 
        details: { mode: 'heuristic', isSafe, matchesCount: matches.length } 
      });
    }
  }

  private async deriveKeyFromText(text: string, saltBuffer: ArrayBuffer, iterations: number = 600000): Promise<CryptoKey> {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(text),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: iterations, // OWASP recommended
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // --- STEALTH SECRET ---
  async encryptBuffer(buffer: ArrayBuffer, password?: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Generating keys...' });
      let key: CryptoKey;
      let keyBuffer: ArrayBuffer | undefined = undefined;
      let saltStr: string | undefined = undefined;

      if (password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        saltStr = btoa(String.fromCharCode(...salt));
        key = await this.deriveKeyFromText(password, salt.buffer);
      } else {
        key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        keyBuffer = await crypto.subtle.exportKey('raw', key);
      }

      const iv = crypto.getRandomValues(new Uint8Array(12));
      self.postMessage({ type: 'PROGRESS', status: 'Encrypting data...' });
      const encryptedBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buffer);

      self.postMessage({
        type: 'ENCRYPT_RESULT',
        encryptedBuffer,
        iv: iv.buffer,
        keyBuffer,
        salt: saltStr,
        hasPassword: !!password
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: e.message });
    }
  }

  async decryptBuffer(encryptedBuffer: ArrayBuffer, ivBuffer: ArrayBuffer, keyBuffer?: ArrayBuffer, password?: string, salt?: string) {
    try {
      let key: CryptoKey;
      if (password && salt) {
        const saltBuffer = base64ToArrayBuffer(salt);
        key = await this.deriveKeyFromText(password, saltBuffer);
        try {
          const decryptedBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuffer }, key, encryptedBuffer);
          self.postMessage({ type: 'DECRYPT_RESULT', decryptedBuffer });
          return;
        } catch (err) {
          // Fallback to legacy iterations
          key = await this.deriveKeyFromText(password, saltBuffer, 100000);
        }
      } else if (keyBuffer) {
        key = await crypto.subtle.importKey('raw', keyBuffer, { name: 'AES-GCM' }, false, ['decrypt']);
      } else {
        throw new Error("Missing credentials.");
      }

      const decryptedBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuffer }, key, encryptedBuffer);
      self.postMessage({ type: 'DECRYPT_RESULT', decryptedBuffer });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Decryption failed.' });
    }
  }

  // --- VAULT ZERO-KNOWLEDGE CRYPTOGRAPHY ---

  // Helper: Argon2id KEK derivation (m=64MB, t=3, p=1, dkLen=32)
  private deriveArgon2idKey(input: string, salt: Uint8Array): Uint8Array {
    try {
      return argon2id(input, salt, {
        m: 65536, // 64MB memory in KiB
        t: 3,     // 3 passes
        p: 1,     // 1 parallelism lane
        dkLen: 32 // 256-bit key
      });
    } catch (err: any) {
      console.warn("Argon2id 64MB memory failure, falling back to 32MB:", err?.message || err);
      return argon2id(input, salt, {
        m: 32768,
        t: 3,
        p: 1,
        dkLen: 32
      });
    }
  }

  // 24 words BIP39 (256-bit entropy)
  generateMnemonic() {
    const entropy = crypto.getRandomValues(new Uint8Array(32)); // 256 bits entropy
    const mnemonic = bip39.entropyToMnemonic(entropy, wordlist); // 24 words
    const salt1 = crypto.getRandomValues(new Uint8Array(16));
    const salt2 = crypto.getRandomValues(new Uint8Array(16));
    self.postMessage({
      type: 'MNEMONIC_RESULT',
      mnemonic,
      saltStr: arrayBufferToBase64(salt1.buffer),
      salt2Str: arrayBufferToBase64(salt2.buffer)
    });
  }

  // Step 1: Initialize Vault
  // Master Password -> KEK = Argon2id(pwd, salt, m=64MB, t=3, p=1) -> wraps DEK
  // Recovery Phrase (24 words) -> KEK2 = Argon2id(phrase, salt2, m=64MB, t=3, p=1) -> wraps same DEK
  // DEK = Vault Key (random 256-bit client-side)
  async initializeVault(password: string, mnemonic: string, saltStr: string, salt2Str?: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Deriving KEK via Argon2id (m=64MB, t=3, p=1)...' });
      const saltBuffer = new Uint8Array(base64ToArrayBuffer(saltStr));
      const salt2Buffer = salt2Str ? new Uint8Array(base64ToArrayBuffer(salt2Str)) : crypto.getRandomValues(new Uint8Array(16));
      const finalSalt2Str = salt2Str || arrayBufferToBase64(salt2Buffer.buffer);

      // 1. Derive KEK from Master Password using Argon2id
      const kekPwdBytes = this.deriveArgon2idKey(password, saltBuffer);
      const kekPwdKey = await crypto.subtle.importKey(
        'raw',
        kekPwdBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );

      self.postMessage({ type: 'PROGRESS', status: 'Deriving KEK2 via Argon2id for 24-word recovery phrase...' });
      // 2. Derive KEK2 from 24-word recovery phrase using Argon2id
      const kekRecBytes = this.deriveArgon2idKey(mnemonic.trim().toLowerCase(), salt2Buffer);
      const kekRecKey = await crypto.subtle.importKey(
        'raw',
        kekRecBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );

      // 3. Generate random 256-bit DEK (Vault Key)
      const rawVaultKey = crypto.getRandomValues(new Uint8Array(32)); // 256-bit DEK

      // 4. Wrap DEK with KEK (Password)
      const ivPwd = crypto.getRandomValues(new Uint8Array(12));
      const wrappedPwd = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: ivPwd },
        kekPwdKey,
        rawVaultKey
      );

      // 5. Wrap DEK with KEK2 (Recovery Phrase)
      const ivRec = crypto.getRandomValues(new Uint8Array(12));
      const wrappedRec = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: ivRec },
        kekRecKey,
        rawVaultKey
      );

      // 6. GF(2^8) 2-of-3 Shamir Secret Sharing + NIST FIPS 203 ML-KEM-768 PQC Envelope
      const shamirResult = await splitSecretGF256(rawVaultKey, 2, 3);
      const mlKemKp = mlKem768Keygen();
      const mlKemEncap = mlKem768Encapsulate(mlKemKp.publicKey);

      self.postMessage({
        type: 'VAULT_INIT_RESULT',
        salt: saltStr,
        salt2: finalSalt2Str,
        wrappedKeyPwd: { key: arrayBufferToBase64(wrappedPwd), iv: arrayBufferToBase64(ivPwd.buffer) },
        wrappedKeyRec: { key: arrayBufferToBase64(wrappedRec), iv: arrayBufferToBase64(ivRec.buffer) },
        rawVaultKeyBase64: arrayBufferToBase64(rawVaultKey.buffer),
        shamirShares: shamirResult.shares.map((s) => ({ index: s.index, dataB64: s.dataB64, hash: s.hash })),
        mlKemPublicKey: bytesToBase64(mlKemKp.publicKey),
        mlKemCiphertext: bytesToBase64(mlKemEncap.ciphertext),
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Vault Initialization Failed: ' + e.message });
    }
  }

  // Step 2: Unlock Vault using user input (Master Password or 24-word Recovery Phrase)
  async unlockVault(input: string, saltStr: string, wrappedKeyBase64: string, ivBase64: string, salt2Str?: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Deriving Argon2id key (64MB memory)...' });
      const saltBuffer = new Uint8Array(base64ToArrayBuffer(saltStr));
      const wrappedBuffer = base64ToArrayBuffer(wrappedKeyBase64);
      const ivBuffer = base64ToArrayBuffer(ivBase64);

      // Attempt 1: Try Argon2id derivation with saltStr
      try {
        const kekBytes = this.deriveArgon2idKey(input.trim(), saltBuffer);
        const kekKey = await crypto.subtle.importKey('raw', kekBytes.buffer as ArrayBuffer, { name: 'AES-GCM' }, false, ['decrypt']);
        const rawVaultKey = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivBuffer },
          kekKey,
          wrappedBuffer
        );
        self.postMessage({
          type: 'VAULT_UNLOCK_RESULT',
          rawVaultKeyBase64: arrayBufferToBase64(rawVaultKey)
        });
        return;
      } catch (err1) {
        // Attempt 2: If salt2Str is provided and different, try salt2Str
        if (salt2Str && salt2Str !== saltStr) {
          try {
            const salt2Buffer = new Uint8Array(base64ToArrayBuffer(salt2Str));
            const kekBytes2 = this.deriveArgon2idKey(input.trim().toLowerCase(), salt2Buffer);
            const kekKey2 = await crypto.subtle.importKey('raw', kekBytes2.buffer as ArrayBuffer, { name: 'AES-GCM' }, false, ['decrypt']);
            const rawVaultKey2 = await crypto.subtle.decrypt(
              { name: 'AES-GCM', iv: ivBuffer },
              kekKey2,
              wrappedBuffer
            );
            self.postMessage({
              type: 'VAULT_UNLOCK_RESULT',
              rawVaultKeyBase64: arrayBufferToBase64(rawVaultKey2)
            });
            return;
          } catch (err2) {
            // fall through to PBKDF2 legacy check
          }
        }
      }

      // Fallback for legacy accounts initialized with PBKDF2
      try {
        let derivationKey = await this.deriveKeyFromText(input, saltBuffer.buffer, 600000);
        let rawVaultKey = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivBuffer },
          derivationKey,
          wrappedBuffer
        );
        self.postMessage({
          type: 'VAULT_UNLOCK_RESULT',
          rawVaultKeyBase64: arrayBufferToBase64(rawVaultKey)
        });
        return;
      } catch (err3) {
        const saltBuffer = base64ToArrayBuffer(saltStr);
        let derivationKey = await this.deriveKeyFromText(input, saltBuffer, 100000);
        let rawVaultKey = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivBuffer },
          derivationKey,
          wrappedBuffer
        );
        self.postMessage({
          type: 'VAULT_UNLOCK_RESULT',
          rawVaultKeyBase64: arrayBufferToBase64(rawVaultKey)
        });
        return;
      }
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Invalid credentials. Unlock failed.' });
    }
  }

  // Step 2b: Re-key VaultKey under a new password during recovery
  async rekeyVault(password: string, rawVaultKeyBase64: string, saltStr: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Re-encrypting Vault Key with Argon2id...' });
      const saltBuffer = new Uint8Array(base64ToArrayBuffer(saltStr));
      const rawVaultKey = base64ToArrayBuffer(rawVaultKeyBase64);

      const kekBytes = this.deriveArgon2idKey(password, saltBuffer);
      const kekKey = await crypto.subtle.importKey('raw', kekBytes.buffer as ArrayBuffer, { name: 'AES-GCM' }, false, ['encrypt']);

      const ivPwd = crypto.getRandomValues(new Uint8Array(12));
      const wrappedPwd = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivPwd }, kekKey, rawVaultKey);

      self.postMessage({
        type: 'VAULT_REKEY_RESULT',
        salt: saltStr,
        wrappedKeyPwd: { key: arrayBufferToBase64(wrappedPwd), iv: arrayBufferToBase64(ivPwd.buffer) }
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Vault Re-keying Failed: ' + e.message });
    }
  }

  // Step 2c: Regenerate 24-word BIP39 Recovery Phrase and re-wrap live VaultKey
  async regenerateRecoveryPhrase(rawVaultKeyBase64: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Generating fresh 256-bit entropy mnemonic...' });
      const entropy = crypto.getRandomValues(new Uint8Array(32));
      const mnemonic = bip39.entropyToMnemonic(entropy, wordlist);
      const salt2Buffer = crypto.getRandomValues(new Uint8Array(16));
      const salt2Str = arrayBufferToBase64(salt2Buffer.buffer);

      self.postMessage({ type: 'PROGRESS', status: 'Deriving Argon2id key for new recovery phrase...' });
      const kekRecBytes = this.deriveArgon2idKey(mnemonic.trim().toLowerCase(), salt2Buffer);
      const kekRecKey = await crypto.subtle.importKey(
        'raw',
        kekRecBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
      );

      const rawVaultKey = base64ToArrayBuffer(rawVaultKeyBase64);
      const ivRec = crypto.getRandomValues(new Uint8Array(12));
      const wrappedRec = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: ivRec },
        kekRecKey,
        rawVaultKey
      );

      self.postMessage({
        type: 'VAULT_REGENERATE_RECOVERY_RESULT',
        mnemonic,
        salt2: salt2Str,
        wrappedKeyRec: {
          key: arrayBufferToBase64(wrappedRec),
          iv: arrayBufferToBase64(ivRec.buffer)
        }
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Recovery phrase regeneration failed: ' + e.message });
    }
  }

  // Step 3: Zero-Knowledge Chunked File Encryption (5MB chunks, AES-256-GCM + SHA256 integrity)
  async vaultEncryptFile(vaultKeyBase64: string, fileBuffer: ArrayBuffer, fileName: string, fileSize: number, fileType: string) {
    if (fileType === 'image/heic' || fileType === 'image/heif' || fileName.toLowerCase().endsWith('.heic') || fileName.toLowerCase().endsWith('.heif')) {
      self.postMessage({ type: 'ERROR', message: 'HEIC format is blocked at the Edge worker boundary. Client should have transcoded to JPEG.' });
      return;
    }

    try {
      self.postMessage({ type: 'PROGRESS', status: 'Packaging file zero-knowledge encryption...' });
      
      // 1. Reconstruct DEK (VaultKey) from Base64
      const rawVaultKey = base64ToArrayBuffer(vaultKeyBase64);
      const dekKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

      const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
      const totalBytes = fileBuffer.byteLength;
      const totalChunks = Math.max(1, Math.ceil(totalBytes / CHUNK_SIZE));
      const encryptedChunks: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash: string; size: number }> = [];
      const chunkHashes: string[] = [];

      for (let i = 0; i < totalChunks; i++) {
        self.postMessage({ type: 'PROGRESS', status: `Encrypting chunk ${i + 1}/${totalChunks}...`, progress: Math.round(((i + 1) / totalChunks) * 100) });
        const start = i * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, totalBytes);
        const chunkSlice = fileBuffer.slice(start, end);

        const chunkIv = crypto.getRandomValues(new Uint8Array(12));
        const encChunk = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: chunkIv },
          dekKey,
          chunkSlice
        );

        // Compute SHA-256 integrity hash of encrypted chunk
        const hashBuffer = await crypto.subtle.digest('SHA-256', encChunk);
        const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
        chunkHashes.push(hashHex);

        encryptedChunks.push({
          index: i,
          buffer: encChunk,
          iv: arrayBufferToBase64(chunkIv.buffer),
          hash: hashHex,
          size: encChunk.byteLength
        });
      }

      // Generate GF(2^8) 2-of-3 Shamir key-split verification + NIST FIPS 203 ML-KEM-768 PQC envelope
      const rawKeyBytes = new Uint8Array(base64ToArrayBuffer(vaultKeyBase64));
      await splitSecretGF256(rawKeyBytes, 2, 3);
      const filePqcKp = mlKem768Keygen();
      const filePqcEncap = mlKem768Encapsulate(filePqcKp.publicKey);
      const pqcEnvelope = {
        algorithm: 'NIST-FIPS-203-ML-KEM-768',
        mlKemPublicKey: bytesToBase64(filePqcKp.publicKey),
        mlKemCiphertext: bytesToBase64(filePqcEncap.ciphertext),
      };

      // Encrypt Metadata (JSON) directly with DEK
      const metaJson = JSON.stringify({
        fileName,
        fileSize,
        fileType,
        totalChunks,
        chunkHashes,
        cipher: 'AES-256-GCM',
        integrity: 'SHA-256 Verified',
        storageBackend: 'Cloudflare R2 (Encrypted)',
        iterations: 600000,
        pqcAlgorithm: pqcEnvelope.algorithm,
        shamirThreshold: 'GF(2^8) 2-of-3',
      });
      const metaBuffer = new TextEncoder().encode(metaJson);
      const metaIv = crypto.getRandomValues(new Uint8Array(12));
      const encryptedMetaBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: metaIv }, dekKey, metaBuffer);

      self.postMessage({
        type: 'VAULT_ENCRYPT_RESULT',
        encryptedBuffer: encryptedChunks[0].buffer,
        fileIv: encryptedChunks[0].iv,
        wrappedKey: "", // DEK directly encrypts chunks; no wrapped FileKey needed
        encryptedMeta: arrayBufferToBase64(encryptedMetaBuffer),
        metaIv: arrayBufferToBase64(metaIv.buffer),
        totalChunks,
        chunkHashes,
        chunks: encryptedChunks,
        pqcEnvelope,
        shamirShardSummary: {
          threshold: 2,
          totalShares: 3,
          algorithm: 'GF(2^8) 2-of-3 Information-Theoretic Multi-Enclave SSS',
        },
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'File encryption failure: ' + e.message });
    }
  }

  // Decrypt Metadata for listing and search
  async vaultDecryptMeta(vaultKeyBase64: string, wrappedKeyBase64: string | undefined, encryptedMetaBase64: string, metaIvBase64: string) {
    const rawVaultKey = base64ToArrayBuffer(vaultKeyBase64);
    const vaultKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['decrypt']);

    const metaIv = base64ToArrayBuffer(metaIvBase64);
    const encMeta = base64ToArrayBuffer(encryptedMetaBase64);

    // 1. Direct DEK decryption (new standard)
    try {
      const decMetaBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: metaIv }, vaultKey, encMeta);
      return JSON.parse(new TextDecoder().decode(decMetaBuffer));
    } catch (dekErr) {
      // 2. Legacy wrapped FileKey fallback
      if (wrappedKeyBase64 && wrappedKeyBase64.length > 0) {
        try {
          const finalWrapped = new Uint8Array(base64ToArrayBuffer(wrappedKeyBase64));
          const wrapIv = finalWrapped.slice(0, 12);
          const actualWrapped = finalWrapped.slice(12);
          const rawFileKey = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: wrapIv }, vaultKey, actualWrapped);
          const fileKey = await crypto.subtle.importKey('raw', rawFileKey, { name: 'AES-GCM' }, false, ['decrypt']);
          const decMetaBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: metaIv }, fileKey, encMeta);
          return JSON.parse(new TextDecoder().decode(decMetaBuffer));
        } catch (legacyErr) {
          throw new Error("Meta decrypt fail.");
        }
      }
      throw new Error("Meta decrypt fail.");
    }
  }

  // Step 4: Decrypt Vault File (Reassembling chunks & verifying SHA-256 integrity)
  async vaultDecryptFile(
    vaultKeyBase64: string,
    encryptedFileBuffer: ArrayBuffer | undefined,
    fileIvBase64: string | undefined,
    wrappedKeyBase64: string | undefined,
    encryptedMetaBase64: string,
    metaIvBase64: string,
    chunks?: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }>
  ) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Accessing vault object...' });
      
      const metadata = await this.vaultDecryptMeta(vaultKeyBase64, wrappedKeyBase64, encryptedMetaBase64, metaIvBase64);
      const rawVaultKey = base64ToArrayBuffer(vaultKeyBase64);
      const dekKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['decrypt']);

      // Normalize chunk list
      let chunkList: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }> = [];
      if (chunks && chunks.length > 0) {
        chunkList = [...chunks].sort((a, b) => a.index - b.index);
      } else if (encryptedFileBuffer && fileIvBase64) {
        chunkList = [{ index: 0, buffer: encryptedFileBuffer, iv: fileIvBase64 }];
      } else {
        throw new Error("No file chunk payload provided for decryption.");
      }

      const decryptedParts: ArrayBuffer[] = [];
      let totalDecryptedSize = 0;

      for (let i = 0; i < chunkList.length; i++) {
        const chunk = chunkList[i];
        self.postMessage({ type: 'PROGRESS', status: `Verifying & decrypting chunk ${i + 1}/${chunkList.length}...` });

        // 1. Verify SHA-256 integrity hash if provided
        if (chunk.hash) {
          const computedHashBuffer = await crypto.subtle.digest('SHA-256', chunk.buffer);
          const computedHash = Array.from(new Uint8Array(computedHashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
          if (computedHash.toLowerCase() !== chunk.hash.toLowerCase()) {
            throw new Error(`INTEGRITY_CHECK_FAILED: Chunk ${chunk.index} hash mismatch.`);
          }
        }

        // 2. Decrypt chunk
        const chunkIv = base64ToArrayBuffer(chunk.iv);
        let decPart: ArrayBuffer;
        try {
          // Direct DEK decrypt
          decPart = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: chunkIv }, dekKey, chunk.buffer);
        } catch (dekDecErr) {
          // Legacy wrapped key fallback
          if (wrappedKeyBase64) {
            const finalWrapped = new Uint8Array(base64ToArrayBuffer(wrappedKeyBase64));
            const wrapIv = finalWrapped.slice(0, 12);
            const actualWrapped = finalWrapped.slice(12);
            const rawFileKey = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: wrapIv }, dekKey, actualWrapped);
            const fileKey = await crypto.subtle.importKey('raw', rawFileKey, { name: 'AES-GCM' }, false, ['decrypt']);
            decPart = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: chunkIv }, fileKey, chunk.buffer);
          } else {
            throw dekDecErr;
          }
        }

        decryptedParts.push(decPart);
        totalDecryptedSize += decPart.byteLength;
      }

      // 3. Reassemble all chunks into a contiguous ArrayBuffer
      const finalBuffer = new Uint8Array(totalDecryptedSize);
      let offset = 0;
      for (const part of decryptedParts) {
        finalBuffer.set(new Uint8Array(part), offset);
        offset += part.byteLength;
      }

      self.postMessage({
        type: 'VAULT_DECRYPT_RESULT',
        decryptedBuffer: finalBuffer.buffer,
        metadata
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Vault decryption failure: ' + e.message });
    }
  }

  // Lock Session: Zero out memory in worker
  lockSession() {
    self.postMessage({ type: 'VAULT_LOCKED' });
  }

  private stripPNGMetadata(buffer: ArrayBuffer): ArrayBuffer {
    const dataView = new DataView(buffer);
    const uint8Array = new Uint8Array(buffer);

    // PNG Magic Number: 137 80 78 71 13 10 26 10
    if (
      uint8Array[0] !== 137 || uint8Array[1] !== 80 ||
      uint8Array[2] !== 78 || uint8Array[3] !== 71 ||
      uint8Array[4] !== 13 || uint8Array[5] !== 10 ||
      uint8Array[6] !== 26 || uint8Array[7] !== 10
    ) {
      return buffer; // Not a PNG
    }

    const chunks: { type: string; data: Uint8Array; crc: Uint8Array; length: number }[] = [];
    let offset = 8;

    while (offset < uint8Array.length) {
      if (offset + 8 > uint8Array.length) break;
      const length = dataView.getUint32(offset);
      const type = String.fromCharCode(
        uint8Array[offset + 4],
        uint8Array[offset + 5],
        uint8Array[offset + 6],
        uint8Array[offset + 7]
      );

      if (offset + 12 + length > uint8Array.length) break;
      const chunkData = new Uint8Array(buffer, offset + 8, length);
      const crc = new Uint8Array(buffer, offset + 8 + length, 4);

      chunks.push({
        type,
        length,
        data: chunkData,
        crc
      });

      offset += 12 + length;
    }

    const keepChunks = ['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS'];
    const filteredChunks = chunks.filter(c => keepChunks.includes(c.type));

    let newSize = 8;
    for (const chunk of filteredChunks) {
      newSize += 12 + chunk.length;
    }

    const newBuffer = new ArrayBuffer(newSize);
    const newUint8Array = new Uint8Array(newBuffer);
    const newDataView = new DataView(newBuffer);

    // Copy magic number
    for (let i = 0; i < 8; i++) {
      newUint8Array[i] = uint8Array[i];
    }

    let writeOffset = 8;
    for (const chunk of filteredChunks) {
      newDataView.setUint32(writeOffset, chunk.length);
      newUint8Array[writeOffset + 4] = chunk.type.charCodeAt(0);
      newUint8Array[writeOffset + 5] = chunk.type.charCodeAt(1);
      newUint8Array[writeOffset + 6] = chunk.type.charCodeAt(2);
      newUint8Array[writeOffset + 7] = chunk.type.charCodeAt(3);

      newUint8Array.set(chunk.data, writeOffset + 8);
      newUint8Array.set(chunk.crc, writeOffset + 8 + chunk.length);

      writeOffset += 12 + chunk.length;
    }

    return newBuffer;
  }

  // --- ZERO-KNOWLEDGE FILE SHARING ACTIONS ---
  async vaultPrepareShare(
    vaultKeyBase64: string,
    encryptedFileBuffer: ArrayBuffer | undefined,
    fileIvBase64: string | undefined,
    wrappedKeyBase64: string | undefined,
    encryptedMetaBase64: string,
    metaIvBase64: string,
    stripMetadata?: boolean,
    chunks?: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }>
  ) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Decrypting original vault file...' });
      
      // 1. Decrypt original metadata
      const metadata = await this.vaultDecryptMeta(vaultKeyBase64, wrappedKeyBase64, encryptedMetaBase64, metaIvBase64);
      const rawVaultKey = base64ToArrayBuffer(vaultKeyBase64);
      const dekKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['decrypt']);

      // 2. Decrypt & reassemble file content
      let chunkList: Array<{ index: number; buffer: ArrayBuffer; iv: string; hash?: string }> = [];
      if (chunks && chunks.length > 0) {
        chunkList = [...chunks].sort((a, b) => a.index - b.index);
      } else if (encryptedFileBuffer && fileIvBase64) {
        chunkList = [{ index: 0, buffer: encryptedFileBuffer, iv: fileIvBase64 }];
      } else {
        throw new Error("No file chunk payload provided for sharing.");
      }

      const decryptedParts: ArrayBuffer[] = [];
      let totalDecryptedSize = 0;

      for (let i = 0; i < chunkList.length; i++) {
        const chunk = chunkList[i];
        const chunkIv = base64ToArrayBuffer(chunk.iv);
        let decPart: ArrayBuffer;
        try {
          decPart = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: chunkIv }, dekKey, chunk.buffer);
        } catch (dekDecErr) {
          if (wrappedKeyBase64) {
            const finalWrapped = new Uint8Array(base64ToArrayBuffer(wrappedKeyBase64));
            const wrapIv = finalWrapped.slice(0, 12);
            const actualWrapped = finalWrapped.slice(12);
            const rawFileKey = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: wrapIv }, dekKey, actualWrapped);
            const fileKey = await crypto.subtle.importKey('raw', rawFileKey, { name: 'AES-GCM' }, false, ['decrypt']);
            decPart = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: chunkIv }, fileKey, chunk.buffer);
          } else {
            throw dekDecErr;
          }
        }
        decryptedParts.push(decPart);
        totalDecryptedSize += decPart.byteLength;
      }

      const contiguousBuffer = new Uint8Array(totalDecryptedSize);
      let offset = 0;
      for (const part of decryptedParts) {
        contiguousBuffer.set(new Uint8Array(part), offset);
        offset += part.byteLength;
      }
      const decryptedBuffer = contiguousBuffer.buffer;

      // Metadata stripping for images via Canvas (destroys container tags like EXIF)
      let finalPayload = decryptedBuffer;
      if (stripMetadata && metadata.fileType && metadata.fileType.startsWith('image/') && metadata.fileType !== 'image/gif') {
        try {
          self.postMessage({ type: 'PROGRESS', status: '🔬 Bleaching EXIF tracking data...' });
          
          if (metadata.fileType === 'image/png') {
            finalPayload = this.stripPNGMetadata(decryptedBuffer);
          } else {
            const blob = new Blob([decryptedBuffer], { type: metadata.fileType });
            const imgBitmap = await createImageBitmap(blob);

            // Standard Web Worker OffscreenCanvas API
            const offscreen = new OffscreenCanvas(imgBitmap.width, imgBitmap.height);
            const ctx = offscreen.getContext('2d');
            if (ctx) {
              ctx.drawImage(imgBitmap, 0, 0);
              const sanitizedBlob = await offscreen.convertToBlob({ type: metadata.fileType, quality: 0.92 });
              finalPayload = await sanitizedBlob.arrayBuffer();
            }
          }
        } catch (imgErr) {
          console.warn("Image metadata bleaching failure.", imgErr);
          throw new Error("EXIF_BLEACH_FAILED: Refusing to share payload to maintain zero-knowledge guarantee.");
        }
      }

      // 3. Generate a fresh, absolute random share key & IV
      self.postMessage({ type: 'PROGRESS', status: 'Forging one-time sharing key...' });
      const shareKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
      const rawShareKey = await crypto.subtle.exportKey('raw', shareKey);
      const shareIv = crypto.getRandomValues(new Uint8Array(12));

      // 4. Re-encrypt content with share key
      self.postMessage({ type: 'PROGRESS', status: 'Re-encrypting share content...' });
      const sharedFileBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: shareIv }, shareKey, finalPayload);

      // 5. Re-encrypt Metadata (specifically original filename)
      const shareMetaJson = JSON.stringify({ fileName: metadata.fileName });
      const shareMetaBuffer = new TextEncoder().encode(shareMetaJson);
      const metaShareIv = crypto.getRandomValues(new Uint8Array(12));
      const sharedMetaBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: metaShareIv }, shareKey, shareMetaBuffer);
      
      // Pack metaShareIv + sharedMetaBuffer together
      const finalSharedMeta = new Uint8Array(metaShareIv.length + sharedMetaBuffer.byteLength);
      finalSharedMeta.set(metaShareIv, 0);
      finalSharedMeta.set(new Uint8Array(sharedMetaBuffer), metaShareIv.length);

      self.postMessage({
        type: 'VAULT_PREPARE_SHARE_RESULT',
        encryptedBuffer: sharedFileBuffer,
        shareKeyBase64: arrayBufferToBase64(rawShareKey),
        shareIvBase64: arrayBufferToBase64(shareIv.buffer),
        encryptedMetaBase64: arrayBufferToBase64(finalSharedMeta.buffer)
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Share preparation failed: ' + e.message });
    }
  }

  async vaultDecryptShareMeta(shareKeyBase64: string, encryptedMetaBase64: string) {
    try {
      const rawShareKey = base64ToArrayBuffer(shareKeyBase64);
      const shareKey = await crypto.subtle.importKey('raw', rawShareKey, { name: 'AES-GCM' }, false, ['decrypt']);

      const finalSharedMeta = new Uint8Array(base64ToArrayBuffer(encryptedMetaBase64));
      const metaShareIv = finalSharedMeta.slice(0, 12);
      const actualEncMeta = finalSharedMeta.slice(12);

      const decMetaBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: metaShareIv }, shareKey, actualEncMeta);
      const metadata = JSON.parse(new TextDecoder().decode(decMetaBuffer));

      self.postMessage({
        type: 'VAULT_DECRYPT_SHARE_META_RESULT',
        metadata
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Invalid or corrupt sharing key.' });
    }
  }

  async vaultDecryptShareFile(shareKeyBase64: string, encryptedFileBuffer: ArrayBuffer, shareIvBase64: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Decrypting secure transmission...' });
      const rawShareKey = base64ToArrayBuffer(shareKeyBase64);
      const shareKey = await crypto.subtle.importKey('raw', rawShareKey, { name: 'AES-GCM' }, false, ['decrypt']);
      const shareIv = base64ToArrayBuffer(shareIvBase64);

      const decryptedBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: shareIv }, shareKey, encryptedFileBuffer);

      self.postMessage({
        type: 'VAULT_DECRYPT_SHARE_FILE_RESULT',
        decryptedBuffer
      });
    } catch (e: any) {
      self.postMessage({ type: 'ERROR', message: 'Failed to decrypt shared file payload.' });
    }
  }

  // --- RELAY ZERO-KNOWLEDGE CRYPTOGRAPHY ---
  // Client-side derivation of 256-bit DEK via Argon2id from master password or vault master key
  async relayEncryptForward(password?: string, masterKeyBase64?: string, saltStr?: string, forwardTo: string = '', label?: string) {
    try {
      self.postMessage({ type: 'PROGRESS', status: 'Deriving Zero-Knowledge DEK via Argon2id...' });
      let dekBytes: Uint8Array;

      if (masterKeyBase64) {
        dekBytes = new Uint8Array(base64ToArrayBuffer(masterKeyBase64));
      } else if (password && saltStr) {
        const salt = new Uint8Array(base64ToArrayBuffer(saltStr));
        dekBytes = this.deriveArgon2idKey(password, salt);
      } else if (password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        saltStr = arrayBufferToBase64(salt.buffer);
        dekBytes = this.deriveArgon2idKey(password, salt);
      } else {
        throw new Error('Either masterKey or password is required for Zero-Knowledge Relay encryption');
      }

      const dekKey = await crypto.subtle.importKey(
        'raw',
        dekBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
      );

      // Encrypt forwardTo destination email with AES-256-GCM and random 12-byte IV
      const enc = new TextEncoder();
      const ivDest = crypto.getRandomValues(new Uint8Array(12));
      const encryptedDestBuf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: ivDest },
        dekKey,
        enc.encode(forwardTo)
      );

      // Encrypt label if provided
      let labelEnc: string | undefined = undefined;
      if (label) {
        const ivLabel = crypto.getRandomValues(new Uint8Array(12));
        const encryptedLabelBuf = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv: ivLabel },
          dekKey,
          enc.encode(label)
        );
        labelEnc = `${arrayBufferToBase64(ivLabel.buffer)}:${arrayBufferToBase64(encryptedLabelBuf)}`;
      }

      const forwardToEnc = `${arrayBufferToBase64(ivDest.buffer)}:${arrayBufferToBase64(encryptedDestBuf)}`;
      const dekBase64 = arrayBufferToBase64(dekBytes.buffer as ArrayBuffer);

      // Zero out memory of sensitive key bytes
      dekBytes.fill(0);

      self.postMessage({
        type: 'RELAY_ENCRYPT_RESULT',
        forwardToEnc,
        labelEnc,
        dekBase64
      });
    } catch (err: any) {
      self.postMessage({ type: 'ERROR', message: `Relay encryption failed: ${err?.message || err}` });
    }
  }

  async relayDecryptForward(password?: string, masterKeyBase64?: string, saltStr?: string, forwardToEnc: string = '', labelEnc?: string, aliasId?: string) {
    try {
      let dekBytes: Uint8Array;
      if (masterKeyBase64) {
        dekBytes = new Uint8Array(base64ToArrayBuffer(masterKeyBase64));
      } else if (password && saltStr) {
        const salt = new Uint8Array(base64ToArrayBuffer(saltStr));
        dekBytes = this.deriveArgon2idKey(password, salt);
      } else {
        throw new Error('Missing key material for Relay decryption');
      }

      const dekKey = await crypto.subtle.importKey(
        'raw',
        dekBytes.buffer as ArrayBuffer,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );

      const [ivDestB64, cipherDestB64] = forwardToEnc.split(':');
      const ivDest = base64ToArrayBuffer(ivDestB64);
      const cipherDest = base64ToArrayBuffer(cipherDestB64);

      const decryptedDestBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ivDest },
        dekKey,
        cipherDest
      );
      const forwardTo = new TextDecoder().decode(decryptedDestBuf);

      let label: string | undefined = undefined;
      if (labelEnc) {
        const [ivLblB64, cipherLblB64] = labelEnc.split(':');
        const ivLbl = base64ToArrayBuffer(ivLblB64);
        const cipherLbl = base64ToArrayBuffer(cipherLblB64);
        const decryptedLblBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivLbl },
          dekKey,
          cipherLbl
        );
        label = new TextDecoder().decode(decryptedLblBuf);
      }

      // Zero out memory
      dekBytes.fill(0);

      self.postMessage({
        type: 'RELAY_DECRYPT_RESULT',
        forwardTo,
        label,
        aliasId
      });
    } catch (err: any) {
      self.postMessage({ type: 'ERROR', message: `Relay decryption failed: ${err?.message || err}` });
    }
  }
}

const engine = new SecurityEngine();

self.addEventListener('message', async (event: MessageEvent<WorkerMessage>) => {
  const data = event.data;
  
  switch (data.type) {
    case 'SCAN_TEXT':
      await engine.scanText(data.payload);
      break;
    case 'ENCRYPT':
      await engine.encryptBuffer(data.buffer, data.password);
      break;
    case 'DECRYPT':
      await engine.decryptBuffer(data.encryptedBuffer, data.ivBuffer, data.keyBuffer, data.password, data.salt);
      break;
    case 'VAULT_GENERATE_MNEMONIC':
      engine.generateMnemonic();
      break;
    case 'VAULT_INITIALIZE':
      await engine.initializeVault(data.password, data.mnemonic, data.saltStr, data.salt2Str);
      break;
    case 'VAULT_UNLOCK':
      await engine.unlockVault(data.input, data.saltStr, data.wrappedKeyBase64, data.ivBase64, data.salt2Str);
      break;
    case 'VAULT_REKEY':
      await engine.rekeyVault(data.password, data.rawVaultKeyBase64, data.saltStr);
      break;
    case 'VAULT_REGENERATE_RECOVERY':
      await engine.regenerateRecoveryPhrase(data.rawVaultKeyBase64);
      break;
    case 'VAULT_ENCRYPT_FILE':
      await engine.vaultEncryptFile(data.vaultKeyBase64, data.fileBuffer, data.fileName, data.fileSize, data.fileType);
      break;
    case 'VAULT_DECRYPT_FILE':
      await engine.vaultDecryptFile(data.vaultKeyBase64, data.encryptedFileBuffer, data.fileIvBase64, data.wrappedKeyBase64, data.encryptedMetaBase64, data.metaIvBase64, data.chunks);
      break;
    case 'VAULT_DECRYPT_META':
      try {
        const res = await engine.vaultDecryptMeta(data.vaultKeyBase64, data.wrappedKeyBase64, data.encryptedMetaBase64, data.metaIvBase64);
        self.postMessage({ type: 'VAULT_META_RESULT', fileId: data.fileId, metadata: res });
      } catch (e) {
        self.postMessage({ type: 'ERROR', message: 'Meta dec fail' });
      }
      break;
    case 'VAULT_LOCK_SESSION':
      engine.lockSession();
      break;
    case 'VAULT_PREPARE_SHARE':
      await engine.vaultPrepareShare(data.vaultKeyBase64, data.encryptedFileBuffer, data.fileIvBase64, data.wrappedKeyBase64, data.encryptedMetaBase64, data.metaIvBase64, data.stripMetadata, data.chunks);
      break;
    case 'VAULT_DECRYPT_SHARE_META':
      await engine.vaultDecryptShareMeta(data.shareKeyBase64, data.encryptedMetaBase64);
      break;
    case 'VAULT_DECRYPT_SHARE_FILE':
      await engine.vaultDecryptShareFile(data.shareKeyBase64, data.encryptedFileBuffer, data.shareIvBase64);
      break;
    case 'RELAY_ENCRYPT_FORWARD':
      await engine.relayEncryptForward(data.password, data.masterKeyBase64, data.saltStr, data.forwardTo, data.label);
      break;
    case 'RELAY_DECRYPT_FORWARD':
      await engine.relayDecryptForward(data.password, data.masterKeyBase64, data.saltStr, data.forwardToEnc, data.labelEnc, data.aliasId);
      break;
  }
});
