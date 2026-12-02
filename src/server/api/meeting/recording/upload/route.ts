import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthorizedUser as resolveMeetingQuotaUser } from '@/lib/authHelper';
import { assertStorageQuota, recordVaultStorageObject } from '@/lib/vaultQuota';
import { getDb, ensureStealthMeetingTables } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { createUploadTicket } from '@/lib/storageAdapter';


// PUT /api/meeting/recording/upload
// Generates dual-tier destination ticket / saves recording metadata for B2 Archival & R2 Vault
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      meetingId,
      duration = 0,
      sizeBytes = 0,
      iv = 'rec_iv',
      encryptedMetadata = '{}',
      userId = 'stealth-user'
    } = body;

    const recordingId = uuidv4();
    const db = getDb();
    await ensureStealthMeetingTables(db);
    const quotaUserId = await resolveMeetingQuotaUser(req).catch(() => null);
    const expectedBytes = Number(sizeBytes) || 100 * 1024 * 1024;
    if (quotaUserId) {
      const quotaCheck = await assertStorageQuota(db, quotaUserId, expectedBytes);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: 413 });
      }
    }
    const ticket = await createUploadTicket({
      userId,
      fileId: recordingId,
      fileSizeBytes: expectedBytes,
      mimeType: 'video/webm',
      targetCategory: 'recording'
    });

    try {
      await db
        .prepare(
          `INSERT INTO stealth_meeting_recordings 
           (id, meeting_id, r2_key, iv, duration, size_bytes, encrypted_metadata, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .bind(recordingId, meetingId || 'adhoc', ticket.key, iv, duration, sizeBytes, encryptedMetadata)
        .run();
      await recordVaultStorageObject({
        db,
        id: `rec_${recordingId}`,
        userId: quotaUserId || userId,
        product: 'meeting',
        storageKey: ticket.key,
        storageBackend: ticket.backend,
        sizeBytes: Number(sizeBytes) || 0,
      });
    } catch {}

    return NextResponse.json({
      success: true,
      recordingId,
      storageKey: ticket.key,
      backend: ticket.backend,
      bucket: ticket.bucket,
      uploadUrl: ticket.uploadUrl,
      isDirectS3Presigned: ticket.isDirectS3Presigned,
      message: ticket.backend === 'b2'
        ? 'Client-encrypted media bundle registered for Backblaze B2 Archival Storage (EU-Central)'
        : 'Client-encrypted media bundle registered for Cloudflare R2 Edge Vault'
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to process recording upload' }, { status: 500 });
  }
}

