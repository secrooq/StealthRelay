import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';
import { deriveUserDekAsync, encryptWithDekAsync } from '@/lib/relayCrypto';
import { resolveAuthorizedUser } from '@/lib/authHelper';


export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const db = getDb();

    // 1. Handle toggle update
    if (typeof body.is_active !== 'undefined') {
      const newStatus = body.is_active ? 1 : 0;
      await db.prepare(`UPDATE relay_aliases SET is_active = ? WHERE id = ? AND user_id = ?`)
        .bind(newStatus, id, userId).run();
    }

    // 2. Handle label and destination_email update
    if (typeof body.label !== 'undefined' || typeof body.destination_email !== 'undefined' || typeof body.destinationEmail !== 'undefined') {
      const newLabel = typeof body.label !== 'undefined' ? body.label.trim() : undefined;
      const newDest = (body.destination_email || body.destinationEmail || '').trim().toLowerCase() || undefined;

      const updates: string[] = [];
      const bindings: any[] = [];

      if (newLabel !== undefined) {
        const dek = await deriveUserDekAsync(userId);
        const labelEnc = await encryptWithDekAsync(newLabel, dek);
        updates.push('label = ?', 'label_enc = ?');
        bindings.push(newLabel, labelEnc);
      }

      if (newDest !== undefined) {
        const dek = await deriveUserDekAsync(userId);
        const forwardEnc = await encryptWithDekAsync(newDest, dek);
        updates.push('destination_email = ?', 'forward_to_enc = ?');
        bindings.push(newDest, forwardEnc);
      }

      if (updates.length > 0) {
        bindings.push(id, userId);
        await db.prepare(`UPDATE relay_aliases SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`)
          .bind(...bindings).run();
      }
    }

    // 3. Handle PGP update
    if (typeof body.encryption_enabled !== 'undefined' || typeof body.pgp_public_key !== 'undefined') {
      const current: any = await db.prepare(`SELECT encryption_enabled, pgp_public_key FROM relay_aliases WHERE id = ? AND user_id = ?`)
        .bind(id, userId).first();

      if (!current) return NextResponse.json({ error: 'Alias not found' }, { status: 404 });

      const newEncVal = typeof body.encryption_enabled !== 'undefined' ? (body.encryption_enabled ? 1 : 0) : current.encryption_enabled;
      const newKeyVal = typeof body.pgp_public_key !== 'undefined' ? body.pgp_public_key : current.pgp_public_key;

      await db.prepare(`UPDATE relay_aliases SET encryption_enabled = ?, pgp_public_key = ? WHERE id = ? AND user_id = ?`)
        .bind(newEncVal, newKeyVal, id, userId).run();
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('[RELAY_PATCH_ERROR]', error);
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = getDb();
    const result = await db.prepare(
      `DELETE FROM relay_aliases WHERE id = ? AND user_id = ?`
    ).bind(id, userId).run();

    if (result && (result as any).changes === 0) {
      return NextResponse.json({ error: 'Alias not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    logger.error('[RELAY_DELETE_ERROR]', error);
    return NextResponse.json({ error: 'Burn operation failed' }, { status: 500 });
  }
}
