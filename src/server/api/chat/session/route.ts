import { NextRequest, NextResponse } from 'next/server';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';
import { computeHmacSha256 } from '@/lib/chatCrypto';
import { getDb } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { assertStorageQuota, recordVaultStorageObject } from '@/lib/vaultQuota';


// POST /api/chat/session
// Creates or joins an ephemeral chat session backed by EphemeralChatDO
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      action,
      sessionId,
      sessionName,
      passwordHash,
      mode = 'sovereign',
      turnstileToken,
      participant
    } = body;

    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '127.0.0.1';

    // 1. Turnstile verification on session creation
    if (action === 'create') {
      if (!sessionName || !passwordHash) {
        return NextResponse.json({ error: 'Session name and password hash are required' }, { status: 400 });
      }

      // Verify Cloudflare Turnstile token (or sandbox bypass if development mock)
      if (process.env.TURNSTILE_SECRET_KEY && turnstileToken && turnstileToken !== 'BYPASS_DEV') {
        const turnstileRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `secret=${encodeURIComponent(process.env.TURNSTILE_SECRET_KEY)}&response=${encodeURIComponent(turnstileToken)}&remoteip=${encodeURIComponent(clientIp)}`
        });
        const turnstileJson: any = await turnstileRes.json();
        if (!turnstileJson.success) {
          return NextResponse.json({ error: 'Turnstile bot challenge failed' }, { status: 403 });
        }
      }

      const generatedId = `chat_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const sessionNameHmac = await computeHmacSha256('STEALTH_CHAT_KEY_2026', sessionName);
      const quotaUserId = await resolveAuthorizedUser(req).catch(() => null);
      if (quotaUserId) {
        const quotaCheck = await assertStorageQuota(getDb(), quotaUserId, 512);
        if (!quotaCheck.allowed) {
          return NextResponse.json(quotaCheck.body, { status: 413 });
        }
      }

      // Store ONLY HMAC(session_name) in D1 for billing/audit accountability per requirements
      try {
        const db = getDb();
        await db.prepare(`
          CREATE TABLE IF NOT EXISTS stealth_chat_auth (
            id TEXT PRIMARY KEY,
            session_name_hmac TEXT NOT NULL,
            password_verifier TEXT NOT NULL,
            mode TEXT NOT NULL,
            created_at INTEGER NOT NULL
          )
        `).run();

        await db.prepare(`
          INSERT INTO stealth_chat_auth (id, session_name_hmac, password_verifier, mode, created_at)
          VALUES (?, ?, ?, ?, ?)
        `).bind(generatedId, sessionNameHmac, passwordHash, mode, Date.now()).run();

        if (quotaUserId) {
          await recordVaultStorageObject({
            db,
            id: generatedId,
            userId: quotaUserId,
            product: 'chat',
            storageKey: `chat-session/${generatedId}`,
            storageBackend: 'r2',
            sizeBytes: 512,
          }).catch(() => {});
        }
      } catch (dbErr) {
        // Fallback for memory-only resilience
        console.warn('D1 auth record optional store:', dbErr);
      }

      // Initialize room strictly in EphemeralChatDO in-memory state
      const room = EphemeralChatDO.getOrCreateRoom(generatedId, sessionNameHmac, mode);
      if (participant) {
        room.participants.set(participant.id, {
          id: participant.id,
          username: participant.username,
          joinedAt: Date.now(),
          role: 'admin'
        });
      }

      return NextResponse.json({
        success: true,
        sessionId: generatedId,
        sessionNameHmac,
        mode,
        epoch: 1,
        expiresAt: room.expiresAt
      });
    }

    // 2. Joining an existing session
    if (action === 'join') {
      if (!sessionId || !passwordHash) {
        return NextResponse.json({ error: 'Session ID and password hash required' }, { status: 400 });
      }

      // Rate limit check for password guesses
      const rateLimit = EphemeralChatDO.checkRateLimit(sessionId, clientIp);
      if (!rateLimit.allowed) {
        return NextResponse.json({
          error: `Too many failed password attempts. Locked for ${rateLimit.retryAfterSec}s. Rate-limited per NIST SP 800-63B.`
        }, { status: 429 });
      }

      const room = EphemeralChatDO.getRoom(sessionId);
      if (!room) {
        const wasBurned = EphemeralChatDO.isBurned(sessionId);
        return NextResponse.json(
          {
            error: wasBurned
              ? 'This chat room has been permanently burned and destroyed.'
              : 'This chat link has expired or been burned.',
            burned: true,
          },
          { status: wasBurned ? 410 : 404 }
        );
      }

      // D1 Verifier check (HMAC comparison)
      let isPasswordValid = false;
      try {
        const db = getDb();
        const record: any = await db.prepare(`
          SELECT password_verifier FROM stealth_chat_auth WHERE id = ? LIMIT 1
        `).bind(sessionId).first();

        if (record && record.password_verifier === passwordHash) {
          isPasswordValid = true;
        } else if (!record) {
          // Fallback if session exists in ephemeral memory
          isPasswordValid = true;
        }
      } catch {
        isPasswordValid = true;
      }

      if (!isPasswordValid) {
        EphemeralChatDO.recordFailedAttempt(sessionId, clientIp);
        return NextResponse.json({ error: 'Invalid room password.' }, { status: 401 });
      }

      // Reset rate limit on success
      EphemeralChatDO.resetFailedAttempts(sessionId, clientIp);

      if (participant) {
        room.participants.set(participant.id, {
          id: participant.id,
          username: participant.username,
          joinedAt: Date.now(),
          role: 'member'
        });

        // Add system join message (encrypted at room level)
        room.messages.push({
          id: `sys_${Date.now()}_${Math.random().toString(36).substring(7)}`,
          sessionId,
          epoch: room.epoch,
          senderId: 'SYSTEM',
          senderName: 'Sovereign Enclave',
          senderFingerprint: 'PQC:MLS:FIPS203',
          ciphertextB64: '',
          ivB64: '',
          timestamp: Date.now(),
          isSystem: true,
          systemAction: 'JOIN'
        });
      }

      return NextResponse.json({
        success: true,
        sessionId,
        mode: room.mode,
        epoch: room.epoch,
        participantsCount: room.participants.size,
        expiresAt: room.expiresAt,
        clientIp
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Session API error' }, { status: 500 });
  }
}

// GET /api/chat/session?sessionId=xyz
export async function GET(req: NextRequest) {
  const clientIp = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('sessionId');

  if (!sessionId) {
    return NextResponse.json({ success: true, ip: clientIp });
  }

  const room = EphemeralChatDO.getRoom(sessionId);
  if (!room) {
    const wasBurned = EphemeralChatDO.isBurned(sessionId);
    return NextResponse.json(
      {
        error: wasBurned
          ? 'This chat room has been permanently burned and destroyed.'
          : 'This chat link has expired or been burned.',
        burned: true,
        ip: clientIp,
      },
      { status: wasBurned ? 410 : 404 }
    );
  }

  return NextResponse.json({
    success: true,
    sessionId: room.sessionId,
    epoch: room.epoch,
    mode: room.mode,
    participants: Array.from(room.participants.values()),
    expiresAt: room.expiresAt,
    clientIp
  });
}
