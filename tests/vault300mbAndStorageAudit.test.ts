import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import {
  MLKEM1024_PUBLIC_KEY_BYTES,
  MLKEM1024_SECRET_KEY_BYTES,
  MLKEM1024_CIPHERTEXT_BYTES,
  MLKEM1024_SHARED_SECRET_BYTES,
  mlKem1024Keygen,
  mlKem1024Encapsulate,
  mlKem1024Decapsulate,
  isValidMlKem1024PublicKey,
  generateVaultPqc1024Envelope,
  verifyAndDecapsulateVaultPqc1024Envelope,
} from '@/lib/pqcCrypto';
import {
  createVaultFileKeyEnvelope,
  unwrapVaultFileDek,
  recoverVaultFileDekFromShamir,
  encryptVaultMetadata,
  decryptVaultMetadata,
  encryptVaultChunk,
  decryptVaultChunk,
  sha256Hex,
} from '@/lib/vaultFileCrypto';
import { combineSecretGF256 } from '@/lib/shamirCrypto';
import { scrubBufferMetadata } from '@/lib/metadataScrubber';
import {
  generateSecurePassword,
  analyzePasswordStrength,
  generatePasswordBatch,
} from '@/lib/passCrypto';

const EXPECTED_16_PRODUCTS = [
  'vault',
  'vanish',
  'relay',
  'pass',
  'writer',
  'sheet',
  'notes',
  'canvas',
  'tasks',
  'calendar',
  'contacts',
  'bookings',
  'meeting',
  'chat',
  'crm',
  'sign',
];

const AUTH_HEADERS = { 'x-dev-bypass': '1' };
let activeBaseUrl = 'http://localhost:3030';
let spawnedNextServer: ChildProcess | null = null;

beforeAll(async () => {
  try {
    const probe = await fetch('http://127.0.0.1:3030/api/vault/quota', { headers: AUTH_HEADERS });
    if (probe.ok) {
      activeBaseUrl = 'http://127.0.0.1:3030';
      return;
    }
  } catch {}

  const ephemeralPort = 3099;
  activeBaseUrl = `http://127.0.0.1:${ephemeralPort}`;
  spawnedNextServer = spawn('npx', ['next', 'dev', '-p', String(ephemeralPort)], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: 'development' },
    stdio: 'pipe',
  });

  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${activeBaseUrl}/api/vault/quota`, { headers: AUTH_HEADERS });
      if (r.ok) return;
    } catch {}
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error(`Ephemeral Next.js test server did not become ready on ${activeBaseUrl}`);
}, 60000);

afterAll(async () => {
  if (spawnedNextServer) {
    const child = spawnedNextServer;
    spawnedNextServer = null;
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 4000);
      child.once('exit', () => {
        clearTimeout(t);
        resolve();
      });
      child.kill('SIGTERM');
    });
  }
});

function makeChunkBuffer(chunkIndex: number, size: number): Uint8Array {
  const buf = new Uint8Array(size);
  const view = new Uint32Array(buf.buffer, buf.byteOffset, Math.floor(size / 4));
  let seed = (chunkIndex + 1) * 0x9e3779b1;
  for (let i = 0; i < view.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    view[i] = seed >>> 0;
  }
  if (chunkIndex === 0 || chunkIndex === 37) {
    const canary = new TextEncoder().encode(`PLAINTEXT_300MB_CANARY_DO_NOT_LEAK_CHUNK_${chunkIndex}`);
    buf.set(canary, 0);
  }
  return buf;
}

describe('Stealth Vault Security, Metadata Scrubber, ML-KEM-1024 & 300MB Benchmark', () => {
  it('1. NIST FIPS 203 ML-KEM-1024 (Category 5) exact key sizes, encapsulation & implicit rejection', () => {
    const kp = mlKem1024Keygen();
    expect(kp.publicKey.length).toBe(MLKEM1024_PUBLIC_KEY_BYTES);
    expect(kp.secretKey.length).toBe(MLKEM1024_SECRET_KEY_BYTES);
    expect(kp.publicKey.length).toBe(1568);
    expect(kp.secretKey.length).toBe(3168);
    expect(isValidMlKem1024PublicKey(kp.publicKey)).toBe(true);

    const enc = mlKem1024Encapsulate(kp.publicKey);
    expect(enc.ciphertext.length).toBe(MLKEM1024_CIPHERTEXT_BYTES);
    expect(enc.ciphertext.length).toBe(1568);
    expect(enc.sharedSecret.length).toBe(MLKEM1024_SHARED_SECRET_BYTES);
    expect(enc.sharedSecret.length).toBe(32);

    const decSs = mlKem1024Decapsulate(kp.secretKey, enc.ciphertext);
    expect(Buffer.from(decSs).equals(Buffer.from(enc.sharedSecret))).toBe(true);

    // Tampered ciphertext must trigger implicit rejection
    const tampered = new Uint8Array(enc.ciphertext);
    tampered[0] ^= 0xff;
    const rejSs = mlKem1024Decapsulate(kp.secretKey, tampered);
    expect(Buffer.from(rejSs).equals(Buffer.from(enc.sharedSecret))).toBe(false);

    // Authenticated VaultPqc1024Envelope
    const envRes = generateVaultPqc1024Envelope({ epoch: 1 });
    expect(envRes.envelope.algorithm).toBe('NIST-FIPS-203-ML-KEM-1024');
    expect(envRes.envelope.securityCategory).toBe(5);
    const verifiedSs = verifyAndDecapsulateVaultPqc1024Envelope(envRes.envelope, envRes.secretKey!);
    expect(Buffer.from(verifiedSs).equals(Buffer.from(envRes.sharedSecret))).toBe(true);
  });

  it('2. Vault File Crypto v2: AES-256-GCM DEK wrap, GF(2^8) 2-of-3 Shamir recovery & chunk AAD tamper detection', async () => {
    const masterRaw = crypto.randomBytes(32);
    const created = await createVaultFileKeyEnvelope(new Uint8Array(masterRaw));
    expect(created.envelope.version).toBe(2);
    expect(created.envelope.pqcAlgorithm).toBe('NIST-FIPS-203-ML-KEM-1024');
    expect(created.envelope.shamirSpec).toBe('GF(2^8)-2-of-3');
    expect(created.envelope.shamirShares.length).toBe(3);

    // Normal unwrap
    const unwrapped = await unwrapVaultFileDek(created.wrappedKeyJson, new Uint8Array(masterRaw));
    expect(Buffer.from(unwrapped.dekRaw).equals(Buffer.from(created.dekRaw))).toBe(true);

    // Recover from any 2 of 3 GF(2^8) Shamir shares
    for (const pair of [
      [1, 2],
      [1, 3],
      [2, 3],
    ] as [number, number][]) {
      const recovered = await recoverVaultFileDekFromShamir(created.envelope, new Uint8Array(masterRaw), pair);
      expect(Buffer.from(recovered).equals(Buffer.from(created.dekRaw))).toBe(true);
    }

    // 1 share alone cannot reconstruct DEK (must throw or diverge)
    let singleShareRecovered = false;
    try {
      const firstSharePlain = await recoverVaultFileDekFromShamir(created.envelope, new Uint8Array(masterRaw), [1, 1]);
      singleShareRecovered = Buffer.from(firstSharePlain).equals(Buffer.from(created.dekRaw));
    } catch {
      singleShareRecovered = false;
    }
    expect(singleShareRecovered).toBe(false);
    await expect(combineSecretGF256([])).rejects.toThrow();

    // Encrypted metadata leaks zero plaintext filename
    const metaEnc = await encryptVaultMetadata(
      { fileName: 'top-secret-board-deck.pdf', fileSize: 12345 },
      created.dekKey
    );
    const metaBytes = Buffer.from(metaEnc.encryptedMetaB64, 'base64').toString('utf8');
    expect(metaBytes).not.toContain('top-secret-board-deck');
    const metaDec = await decryptVaultMetadata<{ fileName: string; fileSize: number }>(
      metaEnc.encryptedMetaB64,
      metaEnc.metaIvB64,
      unwrapped.dekKey
    );
    expect(metaDec.fileName).toBe('top-secret-board-deck.pdf');

    // Chunk encryption + AAD binding + tamper detection
    const plainChunk = crypto.randomBytes(64 * 1024);
    const chunkEnc = await encryptVaultChunk(new Uint8Array(plainChunk), created.dekKey, 'vf_test', 0, 2);
    const chunkDec = await decryptVaultChunk(
      chunkEnc.cipherBytes,
      unwrapped.dekKey,
      chunkEnc.ivB64,
      'vf_test',
      0,
      2,
      chunkEnc.ciphertextSha256
    );
    expect(Buffer.from(chunkDec).equals(plainChunk)).toBe(true);

    // Wrong chunk index AAD must reject
    await expect(
      decryptVaultChunk(chunkEnc.cipherBytes, unwrapped.dekKey, chunkEnc.ivB64, 'vf_test', 1, 2)
    ).rejects.toThrow();

    // Tampered ciphertext byte must reject
    const badCipher = new Uint8Array(chunkEnc.cipherBytes);
    badCipher[10] ^= 0x01;
    await expect(
      decryptVaultChunk(badCipher, unwrapped.dekKey, chunkEnc.ivB64, 'vf_test', 0, 2)
    ).rejects.toThrow();
  });

  it('3. Lossless Metadata Scrubber strips EXIF/GPS/PNG/PDF identifying metadata before encryption', () => {
    // Craft synthetic JPEG with APP1 EXIF/GPS segment
    const jpegPayload = Buffer.from('Exif\0\0MM\0*GPS_SECRET_LAT_37.7749_CAMERA_SONY_A7RV', 'ascii');
    const app1Len = jpegPayload.length + 2;
    const syntheticJpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8]), // SOI
      Buffer.from([0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff]),
      jpegPayload,
      Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x02, 0x03, 0xff, 0xd9]), // SOS + data + EOI
    ]);
    const scrubbedJpeg = scrubBufferMetadata(new Uint8Array(syntheticJpeg), 'image/jpeg', 'photo.jpg');
    expect(scrubbedJpeg.report.scrubbed).toBe(true);
    expect(scrubbedJpeg.report.bytesRemoved).toBeGreaterThan(0);
    expect(Buffer.from(scrubbedJpeg.data).toString('ascii')).not.toContain('GPS_SECRET_LAT_37.7749');
    expect(scrubbedJpeg.data[0]).toBe(0xff);
    expect(scrubbedJpeg.data[1]).toBe(0xd8);

    // Craft synthetic PNG with tEXt & eXIf chunks + IDAT + IEND
    const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const mkPngChunk = (type: string, body: Buffer) => {
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32BE(body.length, 0);
      const typeBuf = Buffer.from(type, 'ascii');
      const crcBuf = Buffer.alloc(4); // synthetic
      return Buffer.concat([lenBuf, typeBuf, body, crcBuf]);
    };
    const syntheticPng = Buffer.concat([
      pngSig,
      mkPngChunk('IHDR', Buffer.alloc(13)),
      mkPngChunk('tEXt', Buffer.from('Author\0AUTHOR_CANARY_SECRET', 'ascii')),
      mkPngChunk('eXIf', Buffer.from('GPS_EXIF_CANARY', 'ascii')),
      mkPngChunk('IDAT', Buffer.from([1, 2, 3, 4])),
      mkPngChunk('IEND', Buffer.alloc(0)),
    ]);
    const scrubbedPng = scrubBufferMetadata(new Uint8Array(syntheticPng), 'image/png', 'shot.png');
    expect(scrubbedPng.report.scrubbed).toBe(true);
    const pngText = Buffer.from(scrubbedPng.data).toString('ascii');
    expect(pngText).not.toContain('AUTHOR_CANARY_SECRET');
    expect(pngText).not.toContain('GPS_EXIF_CANARY');
    expect(pngText).toContain('IHDR');
    expect(pngText).toContain('IEND');

    // Craft synthetic PDF with Info dictionary + XMP metadata
    const syntheticPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Author (ClassifiedAgent) /Creator (AcrobatPro) /Producer (SecretMac) >>\nendobj\n<x:xmpmeta>SECRET_XMP_OWNER</x:xmpmeta>\n%%EOF',
      'latin1'
    );
    const scrubbedPdf = scrubBufferMetadata(new Uint8Array(syntheticPdf), 'application/pdf', 'doc.pdf');
    expect(scrubbedPdf.report.scrubbed).toBe(true);
    const pdfOut = Buffer.from(scrubbedPdf.data).toString('latin1');
    expect(pdfOut).not.toContain('ClassifiedAgent');
    expect(pdfOut).not.toContain('SECRET_XMP_OWNER');
    expect(pdfOut.startsWith('%PDF-1.4')).toBe(true);
  });

  it('4. Stealth Pass complex generator modes, constraints, batch & entropy analysis', () => {
    const complex = generateSecurePassword({
      mode: 'password',
      length: 28,
      capitals: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      minNumbers: 4,
      minSymbols: 4,
      excludeChars: 'O0l1',
      noSequential: true,
      noRepeating: true,
    });
    expect(complex.length).toBe(28);
    expect(complex).not.toMatch(/[O0l1]/);
    expect((complex.match(/[0-9]/g) || []).length).toBeGreaterThanOrEqual(4);
    expect((complex.match(/[^a-zA-Z0-9]/g) || []).length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < complex.length; i++) {
      expect(complex[i]).not.toBe(complex[i - 1]); // noRepeating
    }
    const analysis = analyzePasswordStrength(complex);
    expect(analysis.entropyBits).toBeGreaterThanOrEqual(128);
    expect(analysis.score).toBe(4);

    const passphrase = generateSecurePassword({
      mode: 'passphrase',
      wordCount: 6,
      separator: '-',
      wordCase: 'title',
      includeNumberInPassphrase: true,
      includeSymbolInPassphrase: true,
    });
    expect(passphrase.split('-').length).toBeGreaterThanOrEqual(6);

    const apiKey = generateSecurePassword({
      mode: 'token',
      tokenFormat: 'api-key',
      apiPrefix: 'sr_live_',
    });
    expect(apiKey.startsWith('sr_live_')).toBe(true);

    const patterned = generateSecurePassword({
      mode: 'pattern',
      pattern: 'UUll-dddd',
    });
    expect(patterned).toMatch(/^[A-Z]{2}[a-z]{2}-[0-9]{4}$/);

    const batch = generatePasswordBatch({ mode: 'password', length: 20 }, 5);
    expect(batch.length).toBe(5);
    expect(new Set(batch).size).toBe(5);
  });

  it('5. Dual-storage routing policy + live 300MB encrypted upload/download/purge benchmark + 16-product quota 413', async () => {
    // Quick health & routing diagnostics check on running localhost:3030
    const healthRes = await fetch(`${activeBaseUrl}/api/vault/quota`, { headers: AUTH_HEADERS });
    expect(healthRes.status).toBe(200);
    const baselineQuota = await healthRes.json();
    expect(baselineQuota.products.map((p: any) => p.product)).toEqual(EXPECTED_16_PRODUCTS);
    expect(baselineQuota.backends.routingThresholdBytes).toBe(50 * 1024 * 1024);

    const TOTAL_BYTES = 300 * 1024 * 1024; // 314,572,800 bytes
    const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MiB
    const TOTAL_CHUNKS = Math.ceil(TOTAL_BYTES / CHUNK_SIZE); // 38 chunks
    expect(TOTAL_CHUNKS).toBe(38);

    const masterRaw = new Uint8Array(crypto.randomBytes(32));
    const { wrappedKeyJson, dekKey } = await createVaultFileKeyEnvelope(masterRaw);
    const fileId = `vf_bench_${Date.now().toString(36)}`;
    const smallControlId = `vf_ctrl_${Date.now().toString(36)}`;

    let smallControlUploaded = false;
    let largeUploaded = false;

    try {
      // A. Upload small control file (<50MB -> must route to 'r2')
      const smallPlain = Buffer.from('Control R2 File Payload');
      const smallWrap = await createVaultFileKeyEnvelope(masterRaw);
      const smallMeta = await encryptVaultMetadata({ fileName: 'small-r2.txt', fileSize: smallPlain.length }, smallWrap.dekKey);
      const smallChunk = await encryptVaultChunk(new Uint8Array(smallPlain), smallWrap.dekKey, smallControlId, 0, 1);

      const smallFd = new FormData();
      smallFd.append('file', new Blob([new Uint8Array(smallChunk.cipherBytes)]), 'chunk_0.bin');
      smallFd.append('fileId', smallControlId);
      smallFd.append('wrappedKey', smallWrap.wrappedKeyJson);
      smallFd.append('fileIv', smallChunk.ivB64);
      smallFd.append('chunkIv', smallChunk.ivB64);
      smallFd.append('chunkHash', smallChunk.ciphertextSha256);
      smallFd.append('encryptedMetadata', smallMeta.encryptedMetaB64);
      smallFd.append('metaIv', smallMeta.metaIvB64);
      smallFd.append('fileSize', String(smallPlain.length));
      smallFd.append('totalChunks', '1');
      smallFd.append('chunkHashes', JSON.stringify([smallChunk.ciphertextSha256]));

      const smallRes = await fetch(`${activeBaseUrl}/api/vault/upload`, {
        method: 'POST',
        headers: AUTH_HEADERS,
        body: smallFd,
      });
      expect(smallRes.status).toBe(200);
      const smallJson = await smallRes.json();
      expect(smallJson.storageBackend).toBe('r2');
      smallControlUploaded = true;

      // B. Quota 413 Enforcement test across combined 16-product pool
      const oversizeFd = new FormData();
      oversizeFd.append('file', new Blob([new Uint8Array(128)]), 'oversize.bin');
      oversizeFd.append('fileId', `vf_over_${Date.now()}`);
      oversizeFd.append('wrappedKey', smallWrap.wrappedKeyJson);
      oversizeFd.append('fileIv', smallChunk.ivB64);
      oversizeFd.append('encryptedMetadata', smallMeta.encryptedMetaB64);
      oversizeFd.append('metaIv', smallMeta.metaIvB64);
      oversizeFd.append('fileSize', String(2_000_000_000_000)); // 2 TB > quota
      oversizeFd.append('totalChunks', '1');
      oversizeFd.append('chunkHashes', JSON.stringify([smallChunk.ciphertextSha256]));

      const quotaRejectRes = await fetch(`${activeBaseUrl}/api/vault/upload`, {
        method: 'POST',
        headers: AUTH_HEADERS,
        body: oversizeFd,
      });
      expect(quotaRejectRes.status).toBe(413);
      const quotaRejectJson = await quotaRejectRes.json();
      expect(quotaRejectJson.error).toBe('STORAGE_QUOTA_EXCEEDED');

      // C. Live 300 MB Encrypted Upload + Finalize + Integrity Benchmark
      const benchStartMs = performance.now();
      let encryptTimeMs = 0;

      const metaEnc = await encryptVaultMetadata(
        { fileName: 'benchmark-300mb-archive.bin', fileSize: TOTAL_BYTES, fileType: 'application/octet-stream' },
        dekKey
      );

      const chunkHashes: string[] = new Array(TOTAL_CHUNKS).fill('');
      const samplePlainSha: Record<number, string> = {};

      // Chunk 0
      const plain0 = makeChunkBuffer(0, CHUNK_SIZE);
      samplePlainSha[0] = await sha256Hex(plain0);
      const enc0Start = performance.now();
      const enc0 = await encryptVaultChunk(plain0, dekKey, fileId, 0, TOTAL_CHUNKS);
      encryptTimeMs += performance.now() - enc0Start;
      chunkHashes[0] = enc0.ciphertextSha256;

      const initFd = new FormData();
      initFd.append('file', new Blob([new Uint8Array(enc0.cipherBytes)]), 'chunk_0.bin');
      initFd.append('fileId', fileId);
      initFd.append('wrappedKey', wrappedKeyJson);
      initFd.append('fileIv', enc0.ivB64);
      initFd.append('chunkIv', enc0.ivB64);
      initFd.append('chunkHash', enc0.ciphertextSha256);
      initFd.append('encryptedMetadata', metaEnc.encryptedMetaB64);
      initFd.append('metaIv', metaEnc.metaIvB64);
      initFd.append('fileSize', String(TOTAL_BYTES));
      initFd.append('totalChunks', String(TOTAL_CHUNKS));
      initFd.append('chunkHashes', JSON.stringify(chunkHashes));

      const initRes = await fetch(`${activeBaseUrl}/api/vault/upload`, {
        method: 'POST',
        headers: AUTH_HEADERS,
        body: initFd,
      });
      expect(initRes.status).toBe(200);
      const initJson = await initRes.json();
      expect(['b2', 'b2-local-mirror']).toContain(initJson.storageBackend);
      largeUploaded = true;

      // Parallel 4x streaming workers for chunks 1..37
      const queue = Array.from({ length: TOTAL_CHUNKS - 1 }, (_, i) => i + 1);
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length > 0) {
            const idx = queue.shift();
            if (idx === undefined) break;
            const cSize = idx === TOTAL_CHUNKS - 1 ? TOTAL_BYTES - idx * CHUNK_SIZE : CHUNK_SIZE;
            const plain = makeChunkBuffer(idx, cSize);
            if (idx === 18 || idx === 37) {
              samplePlainSha[idx] = await sha256Hex(plain);
            }
            const t0 = performance.now();
            const enc = await encryptVaultChunk(plain, dekKey, fileId, idx, TOTAL_CHUNKS);
            encryptTimeMs += performance.now() - t0;
            chunkHashes[idx] = enc.ciphertextSha256;

            const chunkRes = await fetch(`${activeBaseUrl}/api/vault/chunk`, {
              method: 'POST',
              headers: {
                ...AUTH_HEADERS,
                'Content-Type': 'application/octet-stream',
                'X-Vault-File-Id': fileId,
                'X-Vault-Chunk-Index': String(idx),
                'X-Vault-Chunk-Hash': enc.ciphertextSha256,
                'X-Vault-Chunk-Iv': enc.ivB64,
                'X-Vault-Chunk-Size': String(enc.cipherBytes.byteLength),
              },
              body: Buffer.from(enc.cipherBytes),
            });
            expect(chunkRes.status).toBe(200);
          }
        })
      );

      const finRes = await fetch(`${activeBaseUrl}/api/vault/finalize`, {
        method: 'POST',
        headers: { ...AUTH_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileId,
          chunkHashes,
          totalChunks: TOTAL_CHUNKS,
          fileSize: TOTAL_BYTES,
        }),
      });
      expect(finRes.status).toBe(200);

      const totalElapsedSec = (performance.now() - benchStartMs) / 1000;
      const throughputMBps = (300 / totalElapsedSec).toFixed(2);
      const encryptMBps = (300 / Math.max(0.001, encryptTimeMs / 1000)).toFixed(2);
      console.log(
        `[300MB VAULT BENCHMARK] Total=${totalElapsedSec.toFixed(2)}s | Effective Throughput=${throughputMBps} MB/s | Encrypt Speed=${encryptMBps} MB/s | Backend=${initJson.storageBackend}`
      );

      // Verify zero plaintext leakage in DB list endpoint
      const listRes = await fetch(`${activeBaseUrl}/api/vault/files`, { headers: AUTH_HEADERS });
      const listJson = await listRes.json();
      const listed = (listJson.files || []).find((f: any) => f.id === fileId);
      expect(listed).toBeDefined();
      expect(String(listed.encrypted_meta)).not.toContain('benchmark-300mb-archive');
      expect(String(listed.wrapped_key)).toContain('NIST-FIPS-203-ML-KEM-1024');

      // Verify quota updated accurately after 300MB upload
      const afterQuotaRes = await fetch(`${activeBaseUrl}/api/vault/quota`, { headers: AUTH_HEADERS });
      const afterQuota = await afterQuotaRes.json();
      expect(afterQuota.usedBytes).toBeGreaterThanOrEqual(baselineQuota.usedBytes + TOTAL_BYTES);

      // Verify manifest & decrypt sample chunks (0, 18, 37) + verify ciphertext contains zero plaintext canary
      const manifestRes = await fetch(`${activeBaseUrl}/api/vault/download/${fileId}?manifest=true`, {
        headers: AUTH_HEADERS,
      });
      expect(manifestRes.status).toBe(200);
      const manifest = await manifestRes.json();
      expect(manifest.totalChunks).toBe(38);
      expect(manifest.chunks.length).toBe(38);

      const unwrapped = await unwrapVaultFileDek(manifest.wrappedKey, masterRaw);
      const metaOut = await decryptVaultMetadata<{ fileName: string; fileSize: number }>(
        manifest.encryptedMeta,
        manifest.metaIv,
        unwrapped.dekKey
      );
      expect(metaOut.fileName).toBe('benchmark-300mb-archive.bin');
      expect(metaOut.fileSize).toBe(TOTAL_BYTES);

      for (const sampleIdx of [0, 18, 37]) {
        const cRes = await fetch(`${activeBaseUrl}/api/vault/download/${fileId}?chunk=${sampleIdx}`, {
          headers: AUTH_HEADERS,
        });
        expect(cRes.status).toBe(200);
        const cipherBuf = Buffer.from(await cRes.arrayBuffer());
        expect(cipherBuf.toString('ascii')).not.toContain('PLAINTEXT_300MB_CANARY_DO_NOT_LEAK');

        const cm = manifest.chunks.find((c: any) => Number(c.chunk_index) === sampleIdx);
        const plainDec = await decryptVaultChunk(
          new Uint8Array(cipherBuf),
          unwrapped.dekKey,
          cRes.headers.get('x-chunk-iv') || cm.chunk_iv,
          fileId,
          sampleIdx,
          TOTAL_CHUNKS,
          cRes.headers.get('x-chunk-hash') || cm.chunk_hash
        );
        expect(await sha256Hex(plainDec)).toBe(samplePlainSha[sampleIdx]);
      }
    } finally {
      if (largeUploaded) {
        await fetch(`${activeBaseUrl}/api/vault/files?id=${fileId}`, { method: 'DELETE', headers: AUTH_HEADERS }).catch(() => {});
      }
      if (smallControlUploaded) {
        await fetch(`${activeBaseUrl}/api/vault/files?id=${smallControlId}`, { method: 'DELETE', headers: AUTH_HEADERS }).catch(() => {});
      }
    }
  }, 180000);
});
