import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { putVaultObject, getVaultObject, deleteVaultObject, selectStorageBackend } from '@/lib/storageAdapter';
import { assertStorageQuota, recordVaultStorageObject, deleteVaultStorageObject } from '@/lib/vaultQuota';
import type { EncryptedSheetRecord } from '@/lib/sheetCrypto';


declare global {
  // eslint-disable-next-line no-var
  var __stealthSheetEncryptedStore: Map<string, EncryptedSheetRecord> | undefined;
}

function getMemoryStore(): Map<string, EncryptedSheetRecord> {
  if (!globalThis.__stealthSheetEncryptedStore) {
    globalThis.__stealthSheetEncryptedStore = new Map<string, EncryptedSheetRecord>();
  }
  return globalThis.__stealthSheetEncryptedStore;
}

function isValidEncryptedRecord(body: unknown): body is EncryptedSheetRecord {
  if (!body || typeof body !== 'object') return false;
  const r = body as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.version === 'number' &&
    typeof r.iv === 'string' &&
    typeof r.ciphertext === 'string' &&
    typeof r.integrityHash === 'string' &&
    typeof r.updatedAt === 'string' &&
    typeof r.pqcEnvelope === 'object' &&
    r.pqcEnvelope !== null
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
      return NextResponse.json({ error: 'Invalid spreadsheet ID' }, { status: 400 });
    }

    const ctx = getRequestContext();
    const vaultObj = await getVaultObject({
      storage: ctx.env.STEALTH_STORAGE,
      key: `vault-products/sheet/${id}.enc.json`,
    });
    if (vaultObj) {
      const record = JSON.parse(new TextDecoder().decode(vaultObj.data));
      return NextResponse.json({ record, storageBackend: vaultObj.backend });
    }

    const kv = ctx.env?.STEALTH_KV;
    if (kv) {
      const raw = await kv.get(`sheet_doc:${id}`);
      if (raw) {
        const record = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return NextResponse.json({ record });
      }
    }

    const memRecord = getMemoryStore().get(id);
    if (!memRecord) {
      return NextResponse.json({ error: 'Encrypted spreadsheet not found' }, { status: 404 });
    }

    return NextResponse.json({ record: memRecord });
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve encrypted spreadsheet' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
      return NextResponse.json({ error: 'Invalid spreadsheet ID' }, { status: 400 });
    }

    const body = await req.json();
    if (!isValidEncryptedRecord(body) || body.id !== id) {
      return NextResponse.json({ error: 'Invalid encrypted spreadsheet envelope' }, { status: 400 });
    }

    const userId = await resolveAuthorizedUser(req);
    const serialized = JSON.stringify(body);
    const byteLength = new TextEncoder().encode(serialized).byteLength;
    const ctx = getRequestContext();

    if (userId) {
      const quotaCheck = await assertStorageQuota(ctx.env.DB, userId, byteLength);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: quotaCheck.status });
      }
    }

    const vaultKey = `vault-products/sheet/${id}.enc.json`;
    const stored = await putVaultObject({
      storage: ctx.env.STEALTH_STORAGE,
      key: vaultKey,
      data: serialized,
      preferredBackend: selectStorageBackend(byteLength, 'application/json'),
      contentType: 'application/json',
    });

    if (userId) {
      await recordVaultStorageObject({
        db: ctx.env.DB,
        id: `sheet:${id}`,
        userId,
        product: 'sheet',
        storageKey: vaultKey,
        storageBackend: stored.storageBackend,
        sizeBytes: byteLength,
      });
    }

    getMemoryStore().set(id, body);

    const kv = ctx.env?.STEALTH_KV;
    if (kv) {
      await kv.put(`sheet_doc:${id}`, serialized);
    }

    return NextResponse.json({ success: true, id, version: body.version, storageBackend: stored.storageBackend });
  } catch {
    return NextResponse.json({ error: 'Failed to store encrypted spreadsheet' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
      return NextResponse.json({ error: 'Invalid spreadsheet ID' }, { status: 400 });
    }

    getMemoryStore().delete(id);

    const ctx = getRequestContext();
    const userId = await resolveAuthorizedUser(req);
    const vaultKey = `vault-products/sheet/${id}.enc.json`;
    await deleteVaultObject({ storage: ctx.env.STEALTH_STORAGE, key: vaultKey });
    await deleteVaultStorageObject(ctx.env.DB, `sheet:${id}`, userId || undefined);

    const kv = ctx.env?.STEALTH_KV;
    if (kv) {
      await kv.delete(`sheet_doc:${id}`);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to purge encrypted spreadsheet' }, { status: 500 });
  }
}
