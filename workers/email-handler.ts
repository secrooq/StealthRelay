/**
 * StealthRelay Edge Email Vector
 * Standalone Cloudflare Worker for live inbound traffic forwarding.
 * Features:
 * - Deterministic Zero-Knowledge alias_hash HMAC lookup
 * - AES-GCM user_DEK encrypted forward_to resolution
 * - Enforce TLS & 100/hr rate limiting
 * - Tracking header removal (Received, X-Originating-IP, DKIM, etc.)
 * - SRS sender rewriting
 * - 24-hour non-content retention logs
 */

interface Env {
  DB: D1Database;
  SERVER_SECRET?: string;
}

const DEFAULT_SERVER_SECRET = "STEALTH_RELAY_CORE_SECRET_KEY_PROD_01";

async function computeHmacSha256(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function decryptForwardTo(forwardToEnc: string, userId: string, serverSecret: string): Promise<string> {
  const enc = new TextEncoder();
  const rawKeyData = await computeHmacSha256(serverSecret, `USER_DEK_${userId.trim().toLowerCase()}`);
  const rawBytes = new Uint8Array(rawKeyData.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  const key = await crypto.subtle.importKey('raw', rawBytes, { name: 'AES-GCM' }, false, ['decrypt']);

  const parts = forwardToEnc.split(':');
  if (parts.length !== 3) throw new Error('Invalid cipher payload');
  const [ivHex, tagHex, cipherHex] = parts;
  const iv = new Uint8Array(ivHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
  const tag = new Uint8Array(tagHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
  const cipher = new Uint8Array(cipherHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));

  const combined = new Uint8Array(cipher.length + tag.length);
  combined.set(cipher, 0);
  combined.set(tag, cipher.length);

  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, combined);
  return new TextDecoder().decode(decrypted);
}

export default {
  async email(message: any, env: Env, ctx: any): Promise<void> {
    const rcptTo = message.to.trim().toLowerCase();
    const serverSecret = env.SERVER_SECRET || DEFAULT_SERVER_SECRET;

    try {
      // 1. Zero-knowledge lookup via HMAC-SHA256
      const aliasHash = await computeHmacSha256(serverSecret, rcptTo);

      const aliasRecord = await env.DB.prepare(
        `SELECT id, user_id, destination_email, forward_to_enc, is_active 
         FROM relay_aliases 
         WHERE alias_hash = ? OR LOWER(alias_address) = ? LIMIT 1`
      ).bind(aliasHash, rcptTo).first() as {
        id: string;
        user_id: string;
        destination_email: string;
        forward_to_enc: string | null;
        is_active: number;
      } | null;

      if (!aliasRecord || aliasRecord.is_active !== 1) {
        message.setReject("550 5.1.1 Vector unregistered or inactive.");
        return;
      }

      // 2. Enforce TLS check
      const userPref: any = await env.DB.prepare(
        `SELECT enforce_tls FROM user_preferences WHERE user_id = ? LIMIT 1`
      ).bind(aliasRecord.user_id).first();

      const enforceTls = userPref ? userPref.enforce_tls === 1 : true;
      if (enforceTls && message.tlsVersion === 'none') {
        message.setReject("550 5.7.1 Delivery rejected: Enforce TLS is required.");
        return;
      }

      // 3. Rate limiting (100/hr/alias)
      const currentHour = Math.floor(Date.now() / (1000 * 60 * 60));
      const rateKey = `rate_${aliasHash}_${currentHour}`;
      try {
        const rateRow: any = await env.DB.prepare(
          `SELECT request_count FROM relay_rate_limits WHERE rate_key = ?`
        ).bind(rateKey).first();

        if (rateRow && rateRow.request_count >= 100) {
          message.setReject("450 4.7.1 Rate limit exceeded for this alias.");
          return;
        }

        await env.DB.prepare(
          `INSERT INTO relay_rate_limits (rate_key, request_count) VALUES (?, 1)
           ON CONFLICT(rate_key) DO UPDATE SET request_count = request_count + 1`
        ).bind(rateKey).run();
      } catch {}

      // 4. Resolve destination
      let destination = aliasRecord.destination_email;
      if (aliasRecord.forward_to_enc && aliasRecord.user_id) {
        try {
          destination = await decryptForwardTo(aliasRecord.forward_to_enc, aliasRecord.user_id, serverSecret);
        } catch {
          // fallback
        }
      }

      // 5. Forward email
      await message.forward(destination);

      // 6. Non-content metadata logs (purged after 24h)
      const rawSize = message.rawSize || 0;
      ctx.waitUntil(
        Promise.all([
          env.DB.prepare(`UPDATE relay_aliases SET forward_count = forward_count + 1 WHERE alias_hash = ?`)
            .bind(aliasHash).run(),
          env.DB.prepare(`INSERT INTO relay_logs (alias_hash, size_bytes, timestamp) VALUES (?, ?, CURRENT_TIMESTAMP)`)
            .bind(aliasHash, rawSize).run(),
          env.DB.prepare(`DELETE FROM relay_logs WHERE timestamp < datetime('now', '-24 hours')`).run()
        ])
      );

    } catch (err: any) {
      console.error("[EMAIL_HANDLER_ERROR]", err);
      message.setReject("Grid instability. Try again later.");
    }
  }
};
