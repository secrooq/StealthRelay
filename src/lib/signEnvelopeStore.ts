import { getDb, getRequestContext, ensureStealthSignTables } from '@/lib/db';
import type { StealthSignEnvelope } from '@/lib/signCrypto';
import { verifyEnvelopePassword } from '@/lib/signCrypto';
import { putVaultObject, deleteVaultObject } from '@/lib/storageAdapter';
import { recordVaultStorageObject, deleteVaultStorageObject } from '@/lib/vaultQuota';

export interface StoredEnvelopeRecord {
  id: string;
  ownerId: string;
  ownerEmail: string;
  envelope: StealthSignEnvelope;
}

declare global {
  // eslint-disable-next-line no-var
  var __stealthSignEnvelopesStore: Map<string, StoredEnvelopeRecord> | undefined;
}

export function getSignMemoryStore(): Map<string, StoredEnvelopeRecord> {
  if (!globalThis.__stealthSignEnvelopesStore) {
    globalThis.__stealthSignEnvelopesStore = new Map<string, StoredEnvelopeRecord>();
  }
  return globalThis.__stealthSignEnvelopesStore;
}

export function isValidEnvelopeId(id: string): boolean {
  return Boolean(id && /^[a-zA-Z0-9_-]{3,80}$/.test(id));
}

export function sanitizeEnvelopeForPublicView(
  env: StealthSignEnvelope,
  requesterSignerId?: string
): StealthSignEnvelope {
  const cleanSigners = (env.signers || []).map((signer) => {
    const keepPinRequired = Boolean(signer.authType === 'offline_code' && signer.offlinePin);
    const { offlinePin: _pin, ...rest } = signer;
    return {
      ...rest,
      ...(keepPinRequired && (!requesterSignerId || signer.id === requesterSignerId)
        ? { requiresOfflinePin: true }
        : {}),
    } as any;
  });

  let cleanPassword = env.passwordProtection;
  if (cleanPassword?.enabled) {
    cleanPassword = {
      enabled: true,
      hint: cleanPassword.hint,
      passwordHashB64: cleanPassword.passwordHashB64,
      passwordSaltB64: cleanPassword.passwordSaltB64,
    };
  }

  return {
    ...env,
    signers: cleanSigners,
    passwordProtection: cleanPassword,
  };
}

export async function verifyEnvelopeSecretAccess(
  env: StealthSignEnvelope,
  secretInput: string,
  signerId?: string
): Promise<{ ok: boolean; error?: string }> {
  const attempt = secretInput.trim();
  if (!attempt) {
    return { ok: false, error: 'Please enter the required access code or password.' };
  }

  if (env.passwordProtection?.enabled) {
    if (env.passwordProtection.passwordHashB64 && env.passwordProtection.passwordSaltB64) {
      const ok = await verifyEnvelopePassword(
        attempt,
        env.passwordProtection.passwordSaltB64,
        env.passwordProtection.passwordHashB64
      );
      return ok
        ? { ok: true }
        : { ok: false, error: 'Incorrect document password. Please verify the decryption password.' };
    }
    if (env.passwordProtection.password) {
      return attempt === env.passwordProtection.password.trim()
        ? { ok: true }
        : { ok: false, error: 'Incorrect document password. Please verify the decryption password.' };
    }
  }

  const matchedSigner =
    signerId && env.signers?.find((s) => s.id === signerId && s.authType === 'offline_code' && s.offlinePin)
      ? env.signers.find((s) => s.id === signerId)
      : env.signers?.find((s) => s.authType === 'offline_code' && s.offlinePin);

  if (matchedSigner?.offlinePin) {
    return attempt === matchedSigner.offlinePin.trim()
      ? { ok: true }
      : { ok: false, error: 'Incorrect 6-digit verification code. Please check with sender.' };
  }

  return { ok: true };
}

export async function listStoredEnvelopesForUser(userId: string): Promise<StealthSignEnvelope[]> {
  const normalizedUser = userId.trim().toLowerCase();
  const byId = new Map<string, StealthSignEnvelope>();

  const mem = getSignMemoryStore();
  for (const [, rec] of mem) {
    const matchesOwner = rec.ownerId === normalizedUser || rec.ownerEmail.toLowerCase() === normalizedUser;
    const matchesSigner = (rec.envelope.signers || []).some(
      (s) => s.email?.trim().toLowerCase() === normalizedUser
    );
    if (matchesOwner || matchesSigner) {
      byId.set(rec.id, rec.envelope);
    }
  }

  try {
    const db = getDb();
    if (db) {
      await ensureStealthSignTables(db);
      const res: any = await db
        .prepare(
          `SELECT id, owner_id, owner_email, envelope_json, is_trashed
           FROM stealth_sign_envelopes
           ORDER BY updated_at DESC`
        )
        .all();

      const rows = Array.isArray(res?.results) ? res.results : [];
      for (const row of rows) {
        try {
          const parsed = JSON.parse(row.envelope_json) as StealthSignEnvelope;
          const matchesOwner =
            String(row.owner_id || '').toLowerCase() === normalizedUser ||
            String(row.owner_email || '').toLowerCase() === normalizedUser;
          const matchesSigner = (parsed.signers || []).some(
            (s) => s.email?.trim().toLowerCase() === normalizedUser
          );
          if (matchesOwner || matchesSigner) {
            const existing = byId.get(parsed.id);
            if (!existing || (parsed.updatedAt || 0) >= (existing.updatedAt || 0)) {
              byId.set(parsed.id, parsed);
            }
          }
        } catch {}
      }
    }
  } catch {}

  return Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function getStoredEnvelopeById(id: string): Promise<StoredEnvelopeRecord | null> {
  if (!isValidEnvelopeId(id)) return null;

  try {
    const db = getDb();
    if (db) {
      await ensureStealthSignTables(db);
      const row: any = await db
        .prepare(
          `SELECT id, owner_id, owner_email, envelope_json
           FROM stealth_sign_envelopes
           WHERE id = ?`
        )
        .bind(id)
        .first?.();

      const resolvedRow =
        row ||
        (await db
          .prepare(`SELECT id, owner_id, owner_email, envelope_json FROM stealth_sign_envelopes WHERE id = ?`)
          .bind(id)
          .get?.());

      if (resolvedRow?.envelope_json) {
        const parsed = JSON.parse(resolvedRow.envelope_json) as StealthSignEnvelope;
        const record: StoredEnvelopeRecord = {
          id: resolvedRow.id,
          ownerId: String(resolvedRow.owner_id || '').toLowerCase(),
          ownerEmail: String(resolvedRow.owner_email || '').toLowerCase(),
          envelope: parsed,
        };
        getSignMemoryStore().set(id, record);
        return record;
      }
    }
  } catch {}

  return getSignMemoryStore().get(id) || null;
}

export async function upsertStoredEnvelope(
  ownerId: string,
  envelope: StealthSignEnvelope
): Promise<StoredEnvelopeRecord> {
  const normalizedOwner = (ownerId || envelope.ownerEmail || 'guest').trim().toLowerCase();
  const ownerEmail = (envelope.ownerEmail || normalizedOwner).trim().toLowerCase();
  const isTrashed = envelope.status === 'trash' ? 1 : 0;

  const existing = await getStoredEnvelopeById(envelope.id);
  let mergedEnvelope = envelope;
  if (existing?.envelope) {
    // Preserve existing offlinePin or raw password if incoming payload had redacted ones
    const existingPinById = new Map(
      (existing.envelope.signers || [])
        .filter((s) => s.offlinePin)
        .map((s) => [s.id, s.offlinePin])
    );
    mergedEnvelope = {
      ...envelope,
      signers: (envelope.signers || []).map((s) => ({
        ...s,
        offlinePin: s.offlinePin || existingPinById.get(s.id),
      })),
      passwordProtection: envelope.passwordProtection?.enabled
        ? {
            ...existing.envelope.passwordProtection,
            ...envelope.passwordProtection,
          }
        : envelope.passwordProtection,
    };
  }

  const record: StoredEnvelopeRecord = {
    id: mergedEnvelope.id,
    ownerId: existing?.ownerId || normalizedOwner,
    ownerEmail: existing?.ownerEmail || ownerEmail,
    envelope: mergedEnvelope,
  };

  getSignMemoryStore().set(mergedEnvelope.id, record);

  try {
    const serializedJson = JSON.stringify(mergedEnvelope);
    const db = getDb();
    if (db) {
      await ensureStealthSignTables(db);
      await db
        .prepare(
          `INSERT INTO stealth_sign_envelopes (
             id, owner_id, owner_email, title, status, envelope_json, is_trashed, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT(id) DO UPDATE SET
             title = excluded.title,
             status = excluded.status,
             envelope_json = excluded.envelope_json,
             is_trashed = excluded.is_trashed,
             updated_at = CURRENT_TIMESTAMP`
        )
        .bind(
          record.id,
          record.ownerId,
          record.ownerEmail,
          mergedEnvelope.title || mergedEnvelope.fileName || 'Untitled Envelope',
          mergedEnvelope.status || 'draft',
          serializedJson,
          isTrashed
        )
        .run();
    }

    try {
      const ctx = getRequestContext();
      const storage = ctx.env.STEALTH_STORAGE;
      const storageKey = `vault-products/sign/${record.id}.enc.json`;
      const encoded = new TextEncoder().encode(serializedJson);
      const putRes = await putVaultObject({
        storage,
        key: storageKey,
        data: encoded,
        preferredBackend: 'r2',
        contentType: 'application/json',
      });
      if (db) {
        await recordVaultStorageObject({
          db,
          id: `sign_${record.id}`,
          userId: record.ownerId,
          product: 'sign',
          storageKey,
          storageBackend: putRes.storageBackend,
          sizeBytes: encoded.byteLength,
        });
      }
    } catch {}
  } catch {}

  return record;
}

export async function deleteStoredEnvelope(id: string): Promise<void> {
  getSignMemoryStore().delete(id);
  try {
    const db = getDb();
    if (db) {
      await ensureStealthSignTables(db);
      await db.prepare(`DELETE FROM stealth_sign_envelopes WHERE id = ?`).bind(id).run();
      await deleteVaultStorageObject(db, `sign_${id}`);
    }
    try {
      const ctx = getRequestContext();
      await deleteVaultObject({
        storage: ctx.env.STEALTH_STORAGE,
        key: `vault-products/sign/${id}.enc.json`,
      });
    } catch {}
  } catch {}
}
