import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { selectStorageBackend, putVaultObject, getVaultObject } from '@/lib/storageAdapter';
import {
  ALL_16_STEALTH_PRODUCTS,
  type StealthProductKey,
  assertStorageQuota,
  recordVaultStorageObject,
} from '@/lib/vaultQuota';


function mapNamespaceToProduct(ns: string): StealthProductKey {
  const clean = ns.toLowerCase();
  if ((ALL_16_STEALTH_PRODUCTS as readonly string[]).includes(clean)) {
    return clean as StealthProductKey;
  }
  if (clean.includes('book')) return 'bookings';
  if (clean.includes('meet')) return 'meeting';
  if (clean.includes('cal')) return 'calendar';
  if (clean.includes('contact')) return 'contacts';
  if (clean.includes('writ')) return 'writer';
  if (clean.includes('sheet')) return 'sheet';
  if (clean.includes('note')) return 'notes';
  if (clean.includes('task')) return 'tasks';
  if (clean.includes('canvas')) return 'canvas';
  if (clean.includes('pass')) return 'pass';
  if (clean.includes('crm')) return 'crm';
  if (clean.includes('sign')) return 'sign';
  if (clean.includes('vanish')) return 'vanish';
  if (clean.includes('relay')) return 'relay';
  if (clean.includes('chat')) return 'chat';
  return 'vault';
}

/**
 * Unified Stealth Vault Combined Storage Endpoint (R2 + B2 via STEALTH_STORAGE).
 * All 16 products share one combined Stealth Vault pool and quota ledger here.
 */
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const namespace = (req.nextUrl.searchParams.get('namespace') || 'global').replace(/[^a-zA-Z0-9_-]/g, '_');
    const key = (req.nextUrl.searchParams.get('key') || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const storageKey = `vault-kv/${userId}/${namespace}/${key}.json`;

    const ctx = getRequestContext();
    const obj = await getVaultObject({
      storage: ctx.env.STEALTH_STORAGE,
      key: storageKey,
    });
    if (!obj) {
      return NextResponse.json({ found: false, value: null });
    }
    const text = new TextDecoder().decode(obj.data);
    return NextResponse.json({ found: true, value: JSON.parse(text), backend: obj.backend });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Vault read failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json();
    const namespace = String(body.namespace || 'global').replace(/[^a-zA-Z0-9_-]/g, '_');
    const key = String(body.key || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const serialized = JSON.stringify(body.value ?? null);
    const bytes = new TextEncoder().encode(serialized);

    const ctx = getRequestContext();
    const quotaCheck = await assertStorageQuota(ctx.env.DB, userId, bytes.byteLength);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: quotaCheck.status });
    }

    const preferredBackend = selectStorageBackend(bytes.byteLength, 'application/json');
    const storageKey = `vault-kv/${userId}/${namespace}/${key}.json`;

    const stored = await putVaultObject({
      storage: ctx.env.STEALTH_STORAGE,
      key: storageKey,
      data: serialized,
      preferredBackend,
      contentType: 'application/json',
      customMetadata: { userId, namespace, key, routedBackend: preferredBackend },
    });

    await recordVaultStorageObject({
      db: ctx.env.DB,
      id: `kv:${userId}:${namespace}:${key}`,
      userId,
      product: mapNamespaceToProduct(namespace),
      storageKey,
      storageBackend: stored.storageBackend,
      sizeBytes: bytes.byteLength,
    });

    return NextResponse.json({ ok: true, storageKey, backend: stored.storageBackend });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Vault write failed' }, { status: 500 });
  }
}
