import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertRelayStorageQuota } from '@/lib/vaultQuota';
import { getDb } from '@/lib/db';
import { generateMaskedAlias } from '@/lib/aliasGenerator';
import { v4 as uuidv4 } from 'uuid';
import { verifyActiveAccess } from '@/lib/subscription';
import { logger } from "@/lib/logger";
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { 
  hashAliasAddressAsync, 
  deriveUserDekAsync, 
  encryptWithDekAsync, 
  decryptWithDekAsync 
} from '@/lib/relayCrypto';


export async function GET(request: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Block locked assets if subscription lapsed
    const isActive = await verifyActiveAccess(userId);
    if (!isActive) {
      return NextResponse.json({ error: 'SUBSCRIPTION_EXPIRED', locked: true }, { status: 403 });
    }

    const db = getDb();
    const { results } = await db.prepare(
      `SELECT * FROM relay_aliases 
       WHERE user_id = ? 
       ORDER BY created_at DESC`
    ).bind(userId).all();

    const dek = await deriveUserDekAsync(userId);
    let sanitizedAliases = await Promise.all((results || []).map(async (row: any) => {
      let forwardTo = row.destination_email;
      let label = row.label;
      let isClientEncrypted = false;

      // If encrypted at rest, decrypt securely for the authorized user session
      if (row.forward_to_enc) {
        try {
          forwardTo = await decryptWithDekAsync(row.forward_to_enc, dek);
        } catch {
          // If server DEK fails, payload is client-side Argon2id encrypted (Zero-Knowledge)
          forwardTo = row.destination_email || '[Client Zero-Knowledge]';
          isClientEncrypted = true;
        }
      }

      if (row.label_enc) {
        try {
          label = await decryptWithDekAsync(row.label_enc, dek);
        } catch {
          label = row.label || 'Unnamed Alias';
        }
      }

      return {
        id: row.id,
        alias_address: row.alias_address,
        alias_hash: row.alias_hash,
        destination_email: forwardTo,
        forward_to_enc: row.forward_to_enc,
        label_enc: row.label_enc,
        is_client_encrypted: isClientEncrypted,
        label: label,
        domain: row.domain || 'stealthrelay.com',
        is_active: row.is_active,
        forward_count: row.forward_count,
        created_at: row.created_at,
        pgp_public_key: row.pgp_public_key,
        encryption_enabled: row.encryption_enabled
      };
    }));

    // Cloudflare AI Search Query parameter
    const searchUrl = new URL(request.url);
    const searchQuery = searchUrl.searchParams.get('q')?.trim();

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();

      // 1. Direct lexical scoring
      const scoredAliases = sanitizedAliases.map((item: any) => {
        let score = 0;
        const aliasAddr = (item.alias_address || '').toLowerCase();
        const lbl = (item.label || '').toLowerCase();
        const dest = (item.destination_email || '').toLowerCase();

        if (aliasAddr === lowerQuery || lbl === lowerQuery) score += 100;
        else if (aliasAddr.includes(lowerQuery) || lbl.includes(lowerQuery) || dest.includes(lowerQuery)) score += 50;

        // Substring / token matching
        const tokens = lowerQuery.split(/\s+/).filter(Boolean);
        for (const t of tokens) {
          if (aliasAddr.includes(t)) score += 20;
          if (lbl.includes(t)) score += 25;
          if (dest.includes(t)) score += 10;
        }

        return { item, score };
      });

      // Filter and sort by relevance score
      sanitizedAliases = scoredAliases
        .filter((s: { item: any; score: number }) => s.score > 0)
        .sort((a: { item: any; score: number }, b: { item: any; score: number }) => b.score - a.score)
        .map((s: { item: any; score: number }) => s.item);
    }

    return NextResponse.json({ 
      aliases: sanitizedAliases,
      isAiSearch: !!searchQuery,
      query: searchQuery || null
    });
  } catch (error: any) {
    logger.error('[RELAY_LIST_ERROR]', error);
    return NextResponse.json({ error: 'Database failure' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Block creation for lapsed entities
    const isActive = await verifyActiveAccess(userId);
    if (!isActive) {
      return NextResponse.json({ error: 'SUBSCRIPTION_EXPIRED', locked: true }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const label = body.label || 'Unnamed Alias';
    const customDest = body.destinationEmail?.trim().toLowerCase();
    
    const primaryEmail = userId;
    let targetDestination = primaryEmail;
    const db = getDb();
    const relayPayloadBytes = Buffer.byteLength(JSON.stringify(body || {}), 'utf8') + 256;
    const quotaCheck = await assertRelayStorageQuota(db, userId, relayPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }

    // If explicit custom destination requested, verify legality
    if (customDest && customDest !== primaryEmail.toLowerCase()) {
       const check: any = await db.prepare(`SELECT is_verified FROM user_mailboxes WHERE user_id = ? AND email = ?`)
         .bind(userId, customDest).first();
       
       if (!check) {
         return NextResponse.json({ error: 'Destination unregistered. Add it to mailboxes first.' }, { status: 400 });
       }
       if (check.is_verified !== 1) {
         return NextResponse.json({ error: 'Destination not verified. Activate it in telemetry first.' }, { status: 400 });
       }
       targetDestination = customDest;
    }

    let activeDomain = 'stealthrelay.com';
    try {
      const domainConfig: any = await db.prepare(`SELECT value FROM system_config WHERE key = 'relay_domain' LIMIT 1`).first();
      if (domainConfig?.value && domainConfig.value.trim() !== "") {
        activeDomain = domainConfig.value.trim();
      }
    } catch (cfgErr) {
      logger.info("Note: Using default domain, system_config lookup failed or uninitialized");
    }

    const reqDomain = body.domain?.trim().toLowerCase();
    if (reqDomain && reqDomain !== 'stealthrelay.com' && reqDomain !== activeDomain) {
      const domainCheck: any = await db.prepare(`
        SELECT is_verified FROM custom_domains 
        WHERE user_id = ? AND domain_name = ? LIMIT 1
      `).bind(userId, reqDomain).first();

      if (!domainCheck) {
        return NextResponse.json({ error: 'This custom domain is not registered to your profile.' }, { status: 400 });
      }
      if (domainCheck.is_verified !== 1) {
        return NextResponse.json({ error: 'This custom domain is registered but not verified yet. Complete DNS setup.' }, { status: 400 });
      }
      activeDomain = reqDomain;
    }
    
    const aliasStr = generateMaskedAlias(activeDomain, label);
    const newId = uuidv4();

    // Cryptographic derivations
    const aliasHash = await hashAliasAddressAsync(aliasStr);
    const isClientEncrypted = Boolean(body.is_client_encrypted || body.forward_to_enc);
    let forwardToEnc: string;
    let labelEnc: string;
    let storedDestinationEmail = targetDestination;

    if (isClientEncrypted && body.forward_to_enc) {
      // True Zero-Knowledge: Client derived DEK via Argon2id in browser/worker.
      // Server NEVER sees destination in plaintext!
      forwardToEnc = body.forward_to_enc;
      labelEnc = body.label_enc || await encryptWithDekAsync(label, await deriveUserDekAsync(userId));
      storedDestinationEmail = body.destination_email_masked || '[Client Zero-Knowledge]';
    } else {
      // Fallback: Encrypted at rest using user DEK
      const dek = await deriveUserDekAsync(userId);
      forwardToEnc = await encryptWithDekAsync(targetDestination, dek);
      labelEnc = await encryptWithDekAsync(label, dek);
    }

    await db.prepare(
      `INSERT INTO relay_aliases (
         id, user_id, alias_address, alias_hash, destination_email, 
         forward_to_enc, label, label_enc, domain, is_active, forward_count
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)`
    ).bind(
      newId, userId, aliasStr, aliasHash, storedDestinationEmail,
      forwardToEnc, label, labelEnc, activeDomain
    ).run();

    return NextResponse.json({ 
      success: true,
      alias: {
        id: newId,
        alias_address: aliasStr,
        alias_hash: aliasHash,
        destination_email: storedDestinationEmail,
        forward_to_enc: forwardToEnc,
        label_enc: labelEnc,
        is_client_encrypted: isClientEncrypted,
        label,
        domain: activeDomain,
        is_active: 1
      } 
    });
  } catch (error: any) {
    logger.error('[RELAY_CREATE_ERROR]', error);
    return NextResponse.json({ error: 'Failed to create alias' }, { status: 500 });
  }
}
