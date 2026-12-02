import { describe, it, expect } from 'vitest';

describe('Zero-Knowledge Share & Burn Flow Specification', () => {
  it('generates a 256-bit key and encrypts with AES-GCM without exposing key', async () => {
    // 1. Client generates random 256-bit key
    const rawKey = crypto.getRandomValues(new Uint8Array(32));
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      rawKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );

    // 2. Encrypt plaintext client-side
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode('CLASSIFIED_PAYLOAD_E2E');
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      cryptoKey,
      plaintext
    );

    expect(ciphertext.byteLength).toBeGreaterThan(0);

    // 3. Format link with #k= base64url
    const base64Url = Buffer.from(rawKey)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    
    const shareUrl = `https://stealthrelay.com/s/sample-16charid#k=${base64Url}`;
    expect(shareUrl).toContain('#k=');
    expect(shareUrl).not.toContain('?k='); // Key MUST be in fragment, never query param

    // 4. Receiver extracts from fragment and decrypts
    const hashFragment = shareUrl.split('#')[1];
    const keyParam = new URLSearchParams(hashFragment).get('k');
    expect(keyParam).toBe(base64Url);

    let base64 = keyParam!.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const recoveredKeyBytes = Buffer.from(base64, 'base64');

    const receiverKey = await crypto.subtle.importKey(
      'raw',
      recoveredKeyBytes,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      receiverKey,
      ciphertext
    );

    const recoveredText = new TextDecoder().decode(decrypted);
    expect(recoveredText).toBe('CLASSIFIED_PAYLOAD_E2E');
  });
});
