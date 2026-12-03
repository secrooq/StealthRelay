import { describe, it, expect } from 'vitest';
import {
  generateHybridMlsKeypair,
  encapsulateMlsSecret,
  initMlsGroup,
  sframeEncryptPayload,
  sframeDecryptPayload
} from '../src/lib/meetingCrypto';

describe('Stealth Meeting Cryptographic Engine', () => {
  it('generates hybrid X25519 + ML-KEM-768 keypair and fingerprint', async () => {
    const keypair = await generateHybridMlsKeypair();
    expect(keypair.classicPublicB64).toBeDefined();
    expect(keypair.mlKemPublicB64).toBeDefined();
    expect(keypair.mlDsaIdentityB64).toBeDefined();
    expect(keypair.fingerprint).toMatch(/^[0-9A-F]{2}:[0-9A-F]{2}:/);
  });

  it('performs hybrid KEM encapsulation to derive shared secret', async () => {
    const hostKey = await generateHybridMlsKeypair();
    const guestKEM = await encapsulateMlsSecret(
      hostKey.classicPublicB64,
      hostKey.mlKemPublicB64
    );

    expect(guestKEM.sharedSecretBase64).toBeDefined();
    expect(guestKEM.classicCiphertextB64).toBeDefined();
    expect(guestKEM.mlKemCiphertextB64).toBeDefined();
  });

  it('initializes MLS group state with epoch 1 and ciphersuite', async () => {
    const keypair = await generateHybridMlsKeypair();
    const group = await initMlsGroup('room_pqc_123', 'usr_hasan', keypair.mlDsaIdentityB64);

    expect(group.groupId).toBe('room_pqc_123');
    expect(group.epoch).toBe(1);
    expect(group.roster).toHaveLength(1);
    expect(group.roster[0].role).toBe('host');
  });

  it('encrypts and decrypts media payloads using SFrame AES-GCM', async () => {
    const groupSecret = btoa('thirty_two_byte_mls_secret_key__');
    const sampleAudioFrame = new TextEncoder().encode('OpusAudioDataPayloadSampleFrame1234');

    const sframe = await sframeEncryptPayload(sampleAudioFrame, groupSecret, 101);
    expect(sframe.counter).toBe(101);
    expect(sframe.ciphertextBase64).toBeDefined();
    expect(sframe.tagBase64).toBeDefined();

    const decrypted = await sframeDecryptPayload(sframe, groupSecret);
    const decodedText = new TextDecoder().decode(decrypted);
    expect(decodedText).toBe('OpusAudioDataPayloadSampleFrame1234');
  });
});
