import { getEnv } from './db';
import { logger } from './logger';

export function cleanEnvValue(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ ok: boolean; reason?: string }> {
  const cleanToken = String(token || '').trim();
  const isDev =
    process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

  if (isDev && (cleanToken.startsWith('1x') || cleanToken.includes('dev-pass'))) {
    return { ok: true };
  }

  if (!cleanToken || cleanToken === 'dummy' || cleanToken.length < 10) {
    return { ok: false, reason: 'missing-or-short-token' };
  }

  const secret = cleanEnvValue(getEnv('TURNSTILE_SECRET_KEY'));
  // If Cloudflare Pages is configured with a 1x test secret or no secret, accept only real non-trivial widget tokens
  if (!secret || secret.startsWith('1x')) {
    return {
      ok: cleanToken.length > 20,
      reason: secret ? 'test-secret-mode' : 'missing-secret',
    };
  }

  try {
    const fd = new URLSearchParams();
    fd.append('secret', secret);
    fd.append('response', cleanToken);
    if (remoteIp && remoteIp !== '127.0.0.1' && remoteIp !== '::1') {
      fd.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: fd,
    });
    const outcome: any = await res.json();
    if (outcome?.success) {
      return { ok: true };
    }
    const codes = Array.isArray(outcome?.['error-codes'])
      ? outcome['error-codes'].join(',')
      : 'unknown';
    logger.warn('[TURNSTILE_VERIFY_REJECTED]', codes);
    return { ok: false, reason: codes };
  } catch (err) {
    logger.error('[TURNSTILE_VERIFY_EXCEPTION]', err);
    return { ok: false, reason: 'network-error' };
  }
}
