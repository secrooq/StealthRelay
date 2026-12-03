import { describe, it, expect } from 'vitest';
import {
  splitSecretGF256,
  combineSecretGF256,
  generateDualStorageShards,
} from '../src/lib/shamirCrypto';
import crypto from 'node:crypto';

describe('Information-Theoretic Galois GF(2^8) Shamir Secret Sharing', () => {
  it('splits and reconstructs 256-bit AES master key with 2-of-3 threshold', async () => {
    const originalKey = new Uint8Array(crypto.randomBytes(32));
    const split = await splitSecretGF256(originalKey, 2, 3);

    expect(split.threshold).toBe(2);
    expect(split.totalShares).toBe(3);
    expect(split.shares.length).toBe(3);

    // Any 2 shares must reconstruct the exact original secret
    const rec12 = await combineSecretGF256([split.shares[0], split.shares[1]]);
    expect(Buffer.from(rec12)).toEqual(Buffer.from(originalKey));

    const rec23 = await combineSecretGF256([split.shares[1], split.shares[2]]);
    expect(Buffer.from(rec23)).toEqual(Buffer.from(originalKey));

    const rec13 = await combineSecretGF256([split.shares[0], split.shares[2]]);
    expect(Buffer.from(rec13)).toEqual(Buffer.from(originalKey));
  });

  it('splits and reconstructs with 3-of-5 threshold for high-security multi-guardian recovery', async () => {
    const originalSecret = new TextEncoder().encode('StealthRelay-Zero-Knowledge-PQC-Master-Secret');
    const split = await splitSecretGF256(originalSecret, 3, 5);

    expect(split.shares.length).toBe(5);

    // 3 distinct shares out of 5
    const recSubset = await combineSecretGF256([
      split.shares[0],
      split.shares[2],
      split.shares[4]
    ]);
    expect(new TextDecoder().decode(recSubset)).toBe('StealthRelay-Zero-Knowledge-PQC-Master-Secret');
  });

  it('generates multi-enclave dual-storage shards for Client, Cloudflare R2, and Backblaze B2', async () => {
    const masterKey = new Uint8Array(crypto.randomBytes(32));
    const dualShards = await generateDualStorageShards(masterKey);

    expect(dualShards.clientShare).toBeDefined();
    expect(dualShards.r2Share).toBeDefined();
    expect(dualShards.b2Share).toBeDefined();

    // Reconstruct using Client + B2 (simulating total Cloudflare outage)
    const recoveredFromDisaster = await combineSecretGF256([
      dualShards.clientShare,
      dualShards.b2Share
    ]);
    expect(Buffer.from(recoveredFromDisaster)).toEqual(Buffer.from(masterKey));

    // Reconstruct using R2 + B2 (simulating lost client device)
    const recoveredFromLostDevice = await combineSecretGF256([
      dualShards.r2Share,
      dualShards.b2Share
    ]);
    expect(Buffer.from(recoveredFromLostDevice)).toEqual(Buffer.from(masterKey));
  });

  it('rejects reconstruction with fewer shares than threshold', async () => {
    const originalKey = new Uint8Array(crypto.randomBytes(32));
    const split = await splitSecretGF256(originalKey, 2, 3);

    // Only 1 share provided
    await expect(combineSecretGF256([split.shares[0]])).rejects.toThrow();
  });
});
