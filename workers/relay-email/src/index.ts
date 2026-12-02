import PostalMime from 'postal-mime';
import * as openpgp from 'openpgp';

export interface Env {
  DB: any; // Cloudflare D1Database
  EMAIL: any; // Cloudflare Email Sending API / Forwarding
  SERVER_SECRET?: string;
  AI?: any; // Cloudflare Workers AI for spam classification
}

const DEFAULT_SERVER_SECRET = "STEALTH_RELAY_CORE_SECRET_KEY_PROD_01";

/**
 * Web Crypto HMAC-SHA256 for worker runtime
 */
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
  const hashArray = Array.from(new Uint8Array(signature));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Constant-time comparison between two strings to eliminate timing side-channel leaks
 */
function constantTimeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Derive User Data Encryption Key (DEK) in Web Crypto
 */
async function deriveUserDekKey(userId: string, serverSecret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const rawKeyData = await computeHmacSha256(serverSecret, `USER_DEK_${userId.trim().toLowerCase()}`);
  const rawBytes = new Uint8Array(rawKeyData.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  return crypto.subtle.importKey('raw', rawBytes, { name: 'AES-GCM' }, false, ['decrypt', 'encrypt']);
}

/**
 * Decrypt AES-256-GCM payload in Web Crypto
 * Formats supported:
 * 1) 3-part hex: iv_hex:tag_hex:cipher_hex
 * 2) 2-part base64: iv_base64:cipher_and_tag_base64 (client-side WebCrypto standard)
 */
async function decryptAesGcm(encryptedPayload: string, key: CryptoKey): Promise<string> {
  const parts = encryptedPayload.split(':');
  if (parts.length === 2) {
    const [ivB64, cipherB64] = parts;
    const ivStr = atob(ivB64);
    const iv = new Uint8Array(ivStr.length);
    for (let i = 0; i < ivStr.length; i++) iv[i] = ivStr.charCodeAt(i);

    const cipherStr = atob(cipherB64);
    const combined = new Uint8Array(cipherStr.length);
    for (let i = 0; i < cipherStr.length; i++) combined[i] = cipherStr.charCodeAt(i);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      combined
    );
    return new TextDecoder().decode(decrypted);
  } else if (parts.length === 3) {
    const [ivHex, tagHex, cipherHex] = parts;
    const iv = new Uint8Array(ivHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
    const tag = new Uint8Array(tagHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
    const cipher = new Uint8Array(cipherHex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));

    // Web Crypto expects ciphertext + tag concatenated
    const combined = new Uint8Array(cipher.length + tag.length);
    combined.set(cipher, 0);
    combined.set(tag, cipher.length);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      combined
    );
    return new TextDecoder().decode(decrypted);
  } else {
    throw new Error('Malformed cipher format');
  }
}

/**
 * Safe SRS0 (Sender Rewriting Scheme) constructor
 * Format: SRS0=HHH=TT=origin_domain=origin_local@relay_domain
 */
async function buildSrsSender(originalSender: string, relayDomain: string, serverSecret: string): Promise<string> {
  try {
    const [senderLocal, senderDomain] = originalSender.split('@');
    if (!senderLocal || !senderDomain) return originalSender;

    const timestamp = Math.floor(Date.now() / (1000 * 60 * 60 * 24)).toString(36);
    const hmacHex = await computeHmacSha256(serverSecret, `${timestamp}${senderDomain}${senderLocal}`);
    const hash = btoa(hmacHex).replace(/[^a-zA-Z0-9]/g, '').slice(0, 4);

    return `SRS0=${hash}=${timestamp}=${senderDomain}=${senderLocal}@${relayDomain}`;
  } catch {
    return originalSender;
  }
}

/**
 * Strips tracking headers from email payload to eliminate user fingerprinting
 */
function sanitizeHeaders(rawHeaders: Array<{ key: string; value: string }>): Array<{ key: string; value: string }> {
  const blocked = [
    'received',
    'x-originating-ip',
    'x-mailer',
    'return-path',
    'dkim-signature',
    'user-agent',
    'x-sender-ip',
    'x-real-ip',
    'x-client-ip'
  ];

  const filtered = rawHeaders.filter(h => {
    const k = h.key.toLowerCase();
    return !blocked.some(b => k === b || k.startsWith(`${b}-`));
  });

  filtered.push({ key: 'X-StealthRelay-Forwarded', value: 'Protected-Zero-Metadata' });
  return filtered;
}

/**
 * Local lightweight heuristic & Workers AI spam scanner
 */
async function analyzeSpam(subject: string, bodyText: string, env: Env): Promise<{ isSpam: boolean; score: number }> {
  // Local rspamd / pattern detection
  const spamSignals = [
    /\b(urgent\s+wire|transfer\s+funds|lottery\s+winner|crypto\s+doubler|viagra|cialis)\b/i,
    /\b(verify\s+your\s+account\s+immediately|suspended\s+account\s+click\s+here)\b/i,
    /\b(nigerian\s+prince|inheritance\s+claim)\b/i
  ];

  let score = 0;
  const content = `${subject} ${bodyText}`;
  for (const pattern of spamSignals) {
    if (pattern.test(content)) score += 5;
  }

  if (score >= 5) {
    return { isSpam: true, score };
  }

  // Cloudflare Workers AI edge model if bound
  if (env.AI) {
    try {
      const aiResult: any = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
        prompt: `Analyze if the following email is malicious spam or phishing. Reply ONLY with SPAM or HAM.\n\nSubject: ${subject}\nBody: ${bodyText.slice(0, 300)}`
      });
      if (aiResult?.response?.trim().toUpperCase().includes('SPAM')) {
        return { isSpam: true, score: 9 };
      }
    } catch {
      // Fail open to avoid dropping legitimate mail if AI is overloaded
    }
  }

  return { isSpam: false, score };
}

export default {
  async email(message: any, env: Env, ctx: any): Promise<void> {
    const serverSecret = env.SERVER_SECRET || DEFAULT_SERVER_SECRET;
    const inboundRecipient = message.to.trim().toLowerCase();
    const senderAddress = message.from.trim().toLowerCase();
    const domainPart = inboundRecipient.split('@')[1] || "stealthrelay.com";

    // 0. HELPDESK INBOUND EMAIL ROUTING (info@stealthrelay.com / support@stealthrelay.com)
    if (inboundRecipient === 'info@stealthrelay.com' || inboundRecipient === 'support@stealthrelay.com') {
      try {
        const parser = new PostalMime();
        const parsed = await parser.parse(message.raw);
        const senderName = (parsed.from?.name || senderAddress.split('@')[0] || 'Customer').slice(0, 120);
        const subject = (parsed.subject || 'Support Inquiry').slice(0, 240);
        const bodyText = (parsed.text || parsed.html || '(Empty email body)').trim();
        const messageId = parsed.messageId || '';

        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS helpdesk_tickets (
            id TEXT PRIMARY KEY,
            ticket_number TEXT NOT NULL UNIQUE,
            sender_email TEXT NOT NULL,
            sender_name TEXT DEFAULT '',
            recipient_email TEXT NOT NULL DEFAULT 'info@stealthrelay.com',
            subject TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'UNASSIGNED',
            priority TEXT NOT NULL DEFAULT 'MEDIUM',
            customer_tier TEXT NOT NULL DEFAULT 'FREE',
            assigned_to TEXT DEFAULT '',
            assigned_by TEXT DEFAULT '',
            last_responder_email TEXT DEFAULT '',
            last_responder_role TEXT DEFAULT '',
            source TEXT DEFAULT 'email',
            message_id TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            assigned_at DATETIME DEFAULT NULL,
            first_response_at DATETIME DEFAULT NULL,
            solved_at DATETIME DEFAULT NULL,
            closed_at DATETIME DEFAULT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `).run();
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS helpdesk_messages (
            id TEXT PRIMARY KEY,
            ticket_id TEXT NOT NULL,
            sender_type TEXT NOT NULL DEFAULT 'CUSTOMER',
            sender_email TEXT NOT NULL,
            sender_name TEXT DEFAULT '',
            responder_role TEXT DEFAULT '',
            body TEXT NOT NULL,
            is_internal INTEGER NOT NULL DEFAULT 0,
            email_dispatched INTEGER NOT NULL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `).run();

        const refMatch = subject.match(/\b(SR-\d{4,})\b/i);
        let existingTicket: any = null;
        if (refMatch) {
          existingTicket = await env.DB.prepare(`SELECT id, status FROM helpdesk_tickets WHERE ticket_number = ? LIMIT 1`)
            .bind(refMatch[1].toUpperCase()).first();
        }

        if (existingTicket) {
          const msgId = `hd_msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
          await env.DB.prepare(`
            INSERT INTO helpdesk_messages (id, ticket_id, sender_type, sender_email, sender_name, body, is_internal, created_at)
            VALUES (?, ?, 'CUSTOMER', ?, ?, ?, 0, CURRENT_TIMESTAMP)
          `).bind(msgId, existingTicket.id, senderAddress, senderName, bodyText).run();
          const nextStatus = existingTicket.status === 'SOLVED' || existingTicket.status === 'PENDING' ? 'OPEN' : existingTicket.status;
          await env.DB.prepare(`UPDATE helpdesk_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
            .bind(nextStatus, existingTicket.id).run();
        } else {
          const countRow: any = await env.DB.prepare(`SELECT COUNT(*) as cnt FROM helpdesk_tickets`).first().catch(() => ({ cnt: 0 }));
          const ticketNumber = `SR-${1001 + Number(countRow?.cnt || 0)}`;
          const subRow: any = await env.DB.prepare(`SELECT plan FROM user_subscriptions WHERE LOWER(user_id) = ? ORDER BY COALESCE(updated_at, created_at) DESC LIMIT 1`)
            .bind(senderAddress).first().catch(() => null);
          const rawPlan = String(subRow?.plan || 'FREE').toUpperCase();
          const customerTier = rawPlan === 'PRO' || rawPlan === 'ELITE' || rawPlan === 'STARTER' ? rawPlan : rawPlan === 'CONTRACTOR' ? 'STARTER' : rawPlan === 'PREMIUM' ? 'PRO' : 'FREE';
          const ticketId = `hd_tkt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
          const msgId = `hd_msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

          await env.DB.prepare(`
            INSERT INTO helpdesk_tickets (
              id, ticket_number, sender_email, sender_name, recipient_email, subject,
              status, priority, customer_tier, source, message_id, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'UNASSIGNED', 'MEDIUM', ?, 'info_email', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          `).bind(ticketId, ticketNumber, senderAddress, senderName, inboundRecipient, subject, customerTier, messageId).run();

          await env.DB.prepare(`
            INSERT INTO helpdesk_messages (id, ticket_id, sender_type, sender_email, sender_name, body, is_internal, created_at)
            VALUES (?, ?, 'CUSTOMER', ?, ?, ?, 0, CURRENT_TIMESTAMP)
          `).bind(msgId, ticketId, senderAddress, senderName, bodyText).run();
        }
        return;
      } catch (hdErr) {
        console.error('[HELPDESK_WORKER_INGEST_ERR]', hdErr);
      }
    }

    // 1. ANONYMOUS REPLY BRIDGE DISPATCH (Outbound reply flow)
    // Format: reply+{token}@domain.com OR mask+{token}@domain.com
    if (inboundRecipient.includes("+")) {
      const parts = inboundRecipient.split('@')[0].split('+');
      const bridgeToken = parts[1]; // base64url encoded original sender
      const maskAddress = parts[0] + '@' + domainPart;

      // Deterministic lookup of the controlling mask via alias_hash
      const maskHash = await computeHmacSha256(serverSecret, maskAddress);
      const aliasMatch: any = await env.DB.prepare(`
        SELECT user_id, destination_email, forward_to_enc, is_active 
        FROM relay_aliases 
        WHERE alias_hash = ? OR alias_address = ? 
        LIMIT 1
      `).bind(maskHash, maskAddress).first();

      if (!aliasMatch || aliasMatch.is_active !== 1) {
        console.warn(`[REPLY_BRIDGE] Rejected. Inactive or unknown mask.`);
        message.setReject("Relay vector closed.");
        return;
      }

      // Decrypt real recipient to verify sender authenticity
      let realOwnerEmail = aliasMatch.destination_email;
      if (aliasMatch.forward_to_enc && aliasMatch.user_id) {
        try {
          const dek = await deriveUserDekKey(aliasMatch.user_id, serverSecret);
          realOwnerEmail = await decryptAesGcm(aliasMatch.forward_to_enc, dek);
        } catch {
          // fallback to destination_email
        }
      }

      // Security check: Only the true owner mailbox can dispatch via the bridge!
      if (senderAddress !== realOwnerEmail.toLowerCase()) {
        console.warn(`[REPLY_BRIDGE] SECURITY ALERT: Unauthorized injection attempt by ${senderAddress}`);
        message.setReject("Unauthorized bridge injector.");
        return;
      }

      try {
        let base64 = bridgeToken.replace(/-/g, '+').replace(/_/g, '/');
        while (base64.length % 4) base64 += '=';
        const targetRecipient = atob(base64);

        const parser = new PostalMime();
        const parsed = await parser.parse(message.raw);

        // Dispatch outbound mail with identity masked as the alias
        if (env.EMAIL?.send) {
          await env.EMAIL.send({
            to: targetRecipient,
            from: maskAddress,
            subject: parsed.subject || "Reply",
            text: parsed.text || "",
            html: parsed.html || ""
          });
        } else {
          await message.forward(targetRecipient);
        }
        return;
      } catch (bridgeErr: any) {
        console.error(`[REPLY_BRIDGE_ERROR]`, bridgeErr);
        message.setReject("Bridge transmission failure.");
        return;
      }
    }

    // 2. ZERO-KNOWLEDGE LOOKUP VIA ALIAS_HASH
    const aliasHash = await computeHmacSha256(serverSecret, inboundRecipient);
    let alias: any = await env.DB.prepare(`
      SELECT id, user_id, destination_email, forward_to_enc, alias_hash, is_active, pgp_public_key, encryption_enabled 
      FROM relay_aliases 
      WHERE alias_hash = ? OR alias_address = ?
      LIMIT 1
    `).bind(aliasHash, inboundRecipient).first();

    // Instant Mask auto-create for unknown address if Pro user / catch-all configured!
    if (!alias) {
      // Check if custom domain catch-all or Pro subscription exists
      const proDomainCatchAll: any = await env.DB.prepare(`
        SELECT cd.user_id, cd.domain_name, us.plan 
        FROM custom_domains cd
        LEFT JOIN user_subscriptions us ON us.user_id = cd.user_id
        WHERE cd.domain_name = ? AND (cd.catch_all_enabled = 1 OR us.plan IN ('PRO', 'PHANTOM', 'ENTERPRISE', 'CONTRACTOR'))
        LIMIT 1
      `).bind(domainPart).first();

      let targetProUser = proDomainCatchAll?.user_id;
      if (!targetProUser) {
        const defaultProUser: any = await env.DB.prepare(`
          SELECT user_id, plan FROM user_subscriptions 
          WHERE status = 'ACTIVE' AND plan IN ('PRO', 'PHANTOM', 'ENTERPRISE', 'CONTRACTOR')
          ORDER BY updated_at DESC LIMIT 1
        `).first();
        if (defaultProUser) {
          targetProUser = defaultProUser.user_id;
        }
      }

      if (targetProUser) {
        const newAliasId = crypto.randomUUID ? crypto.randomUUID() : `auto_${Date.now()}`;
        const autoLabel = `Instant Mask (${inboundRecipient.split('@')[0]})`;
        const autoDek = await deriveUserDekKey(targetProUser, serverSecret);

        // Encrypt targetProUser destination email with DEK
        const encText = new TextEncoder().encode(targetProUser);
        const autoIv = crypto.getRandomValues(new Uint8Array(12));
        const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: autoIv }, autoDek, encText);
        const autoIvB64 = btoa(String.fromCharCode(...autoIv));
        const autoCipherB64 = btoa(String.fromCharCode(...new Uint8Array(cipherBuffer)));
        const autoForwardToEnc = `${autoIvB64}:${autoCipherB64}`;

        await env.DB.prepare(`
          INSERT INTO relay_aliases (id, user_id, alias_address, alias_hash, destination_email, forward_to_enc, label, domain, is_active, forward_count)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0)
        `).bind(newAliasId, targetProUser, inboundRecipient, aliasHash, targetProUser, autoForwardToEnc, autoLabel, domainPart).run();

        alias = {
          id: newAliasId,
          user_id: targetProUser,
          destination_email: targetProUser,
          forward_to_enc: autoForwardToEnc,
          alias_hash: aliasHash,
          is_active: 1,
          pgp_public_key: null,
          encryption_enabled: 0
        };
        console.log(`[INSTANT_MASK] Auto-created new alias ${inboundRecipient} for Pro user ${targetProUser}`);
      }
    }

    if (!alias || alias.is_active !== 1) {
      console.warn(`[INBOUND] Unknown or paused vector for ${inboundRecipient}`);
      message.setReject("550 5.1.1 Recipient address rejected: User unknown or vector paused");
      return;
    }

    // Constant-time HMAC comparison to prevent timing side-channel attacks
    if (alias.alias_hash && !constantTimeCompare(alias.alias_hash, aliasHash)) {
      console.warn(`[INBOUND] Constant-time hash verification mismatch for vector.`);
      message.setReject("550 5.1.1 Recipient address rejected.");
      return;
    }

    // 3. USER PREFERENCES ENFORCEMENT (Enforce TLS)
    const userPref: any = await env.DB.prepare(`
      SELECT enforce_tls, spam_filter FROM user_preferences WHERE user_id = ? LIMIT 1
    `).bind(alias.user_id).first();

    const enforceTls = userPref ? userPref.enforce_tls === 1 : true;
    const spamFilterEnabled = userPref ? userPref.spam_filter === 1 : true;

    // Check TLS security layer
    const isTls = message.tlsVersion && message.tlsVersion !== 'none';
    if (enforceTls && !isTls) {
      console.warn(`[TLS_REJECT] Inbound connection refused: Enforce TLS active but unencrypted transport used.`);
      message.setReject("550 5.7.1 Delivery rejected: Enforce TLS is mandatory for this recipient.");
      return;
    }

    // 4. RATE LIMITING (Max 100/hour/alias)
    const currentHourEpoch = Math.floor(Date.now() / (1000 * 60 * 60));
    const rateLimitKey = `rate_${aliasHash}_${currentHourEpoch}`;
    
    // Clean old rate limits and verify hourly window in D1
    try {
      await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS relay_rate_limits (
          rate_key TEXT PRIMARY KEY,
          request_count INTEGER DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `).run();

      const rateRow: any = await env.DB.prepare(`
        SELECT request_count FROM relay_rate_limits WHERE rate_key = ?
      `).bind(rateLimitKey).first();

      if (rateRow && rateRow.request_count >= 100) {
        console.warn(`[RATE_LIMIT] Alias ${inboundRecipient} exceeded 100 messages/hour quota.`);
        message.setReject("450 4.7.1 Rate limit exceeded for this alias. Try again later.");
        return;
      }

      await env.DB.prepare(`
        INSERT INTO relay_rate_limits (rate_key, request_count) 
        VALUES (?, 1)
        ON CONFLICT(rate_key) DO UPDATE SET request_count = request_count + 1
      `).bind(rateLimitKey).run();
    } catch (rlErr) {
      console.warn("[RATE_LIMIT_WARN]", rlErr);
    }

    // 5. PARSE EMAIL BODY & ANALYZE SPAM
    const parser = new PostalMime();
    const parsedEmail = await parser.parse(message.raw);
    const emailSubject = parsedEmail.subject || "(No Subject)";
    const emailBodyText = parsedEmail.text || "";
    const emailBodyHtml = parsedEmail.html || "";

    if (spamFilterEnabled) {
      const spamCheck = await analyzeSpam(emailSubject, emailBodyText, env);
      if (spamCheck.isSpam && spamCheck.score >= 10) {
        console.warn(`[SPAM_DROP] Severe spam score (${spamCheck.score}) detected. Dropping.`);
        message.setReject("554 5.7.1 Message rejected as spam by security rules.");
        return;
      }
    }

    // 6. RESOLVE DESTINATION EMAIL FROM ENCRYPTED DEK
    let targetDestination = alias.destination_email;
    if (alias.forward_to_enc && alias.user_id) {
      try {
        const dek = await deriveUserDekKey(alias.user_id, serverSecret);
        targetDestination = await decryptAesGcm(alias.forward_to_enc, dek);
      } catch (decErr: any) {
        console.warn(`[DEK_DECRYPT_WARN] Could not decrypt forward_to_enc, falling back to destination_email`, decErr);
      }
    }

    if (!targetDestination) {
      message.setReject("550 Destination unreachable.");
      return;
    }

    // 7. PGP ENCRYPTION LAYER (If enabled)
    let finalSubject = emailSubject;
    let finalText = emailBodyText;
    let finalHtml = emailBodyHtml;

    if (alias.encryption_enabled === 1 && alias.pgp_public_key) {
      try {
        const publicKey = await openpgp.readKey({ armoredKey: alias.pgp_public_key });
        const messageToEncrypt = await openpgp.createMessage({
          text: `From: ${senderAddress}\nSubject: ${emailSubject}\nDate: ${new Date().toISOString()}\n\n${emailBodyText}`
        });
        const encrypted = await openpgp.encrypt({
          message: messageToEncrypt,
          encryptionKeys: publicKey
        });
        finalText = String(encrypted);
        finalHtml = `<pre style="font-family: monospace; background: #f6f5f3; padding: 16px; border-radius: 8px;">${finalText}</pre>`;
        finalSubject = `[PGP Encrypted] ${emailSubject}`;
      } catch (pgpErr: any) {
        console.error(`[PGP_ERROR] Encryption failed:`, pgpErr.message);
      }
    }

    // 8. CONSTRUCT SRS SENDER TO AVOID SPF FAILURES
    const srsSender = await buildSrsSender(senderAddress, domainPart, serverSecret);

    // 9. FORWARDING DISPATCH WITH TRACKING HEADERS STRIPPED
    try {
      if (env.EMAIL?.send) {
        // Build reverse reply bridge token
        const senderToken = btoa(senderAddress).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
        const replyBridgeAddress = `${inboundRecipient.split('@')[0]}+${senderToken}@${domainPart}`;

        const bridgeNotice = `<div style="border-bottom:1px solid #EDEBE7; padding:10px; margin-bottom:16px; color:#8A8884; font-size:12px; font-family:sans-serif;">🛡️ <b>StealthRelay Privacy Active</b> • Headers sanitized. To reply anonymously, send to: <b style="color:#111111;">${replyBridgeAddress}</b></div>`;
        const enrichedHtml = bridgeNotice + (finalHtml || `<pre>${finalText}</pre>`);

        await env.EMAIL.send({
          to: targetDestination,
          from: srsSender,
          headers: {
            'X-StealthRelay-Forwarded': 'Protected-Zero-Metadata',
            'Reply-To': replyBridgeAddress
          },
          subject: finalSubject,
          text: `[StealthRelay Protected Reply Bridge: ${replyBridgeAddress}]\n\n${finalText}`,
          html: enrichedHtml
        });
      } else {
        // Native Cloudflare forwarding
        await message.forward(targetDestination);
      }

      // 10. PRIVACY-PRESERVING TELEMETRY (Never log body; only alias_hash, timestamp, size for 24h)
      const rawSize = message.rawSize || 0;
      ctx.waitUntil(
        Promise.all([
          // Increment forward count
          env.DB.prepare(`UPDATE relay_aliases SET forward_count = forward_count + 1 WHERE alias_hash = ?`)
            .bind(aliasHash).run(),
          // Insert 24-hour retention audit log
          env.DB.prepare(`INSERT INTO relay_logs (alias_hash, size_bytes, timestamp) VALUES (?, ?, CURRENT_TIMESTAMP)`)
            .bind(aliasHash, rawSize).run(),
          // Purge older than 24h
          env.DB.prepare(`DELETE FROM relay_logs WHERE timestamp < datetime('now', '-24 hours')`).run()
        ])
      );

      console.log(`[FORWARD_SUCCESS] Alias hash ${aliasHash.slice(0, 8)}... relayed (${rawSize} bytes).`);
    } catch (fwdErr: any) {
      console.error(`[FORWARD_FAILED]`, fwdErr);
      message.setReject("451 4.3.0 Temporary delivery failure.");
    }
  }
};
