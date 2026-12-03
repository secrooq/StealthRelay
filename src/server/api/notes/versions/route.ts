import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthNotesTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// GET /api/notes/versions?note_id=
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const noteId = searchParams.get('note_id');

    if (!noteId) {
      return NextResponse.json({ error: 'Missing note_id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    // Verify ownership
    const note = await db
      .prepare(`SELECT id, version FROM stealth_notes_items WHERE id = ? AND user_id = ?`)
      .bind(noteId, userId)
      .first();

    if (!note) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const result: any = await db
      .prepare(
        `SELECT id, version, encrypted_data, iv, created_at
         FROM stealth_notes_versions
         WHERE note_id = ?
         ORDER BY version DESC`
      )
      .bind(noteId)
      .all();

    return NextResponse.json({ versions: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch versions' }, { status: 500 });
  }
}

// POST /api/notes/versions/restore
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { note_id, version_id } = body;

    if (!note_id || !version_id) {
      return NextResponse.json({ error: 'Missing note_id or version_id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    const note: any = await db
      .prepare(`SELECT id, version, workspace_id FROM stealth_notes_items WHERE id = ? AND user_id = ?`)
      .bind(note_id, userId)
      .first();

    if (!note) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const targetVersion: any = await db
      .prepare(`SELECT version, encrypted_data, iv FROM stealth_notes_versions WHERE id = ? AND note_id = ?`)
      .bind(version_id, note_id)
      .first();

    if (!targetVersion) {
      return NextResponse.json({ error: 'Target version not found' }, { status: 404 });
    }

    const newVersion = (note.version || 1) + 1;
    const now = new Date().toISOString();

    // Revert note content to the target version payload
    await db
      .prepare(
        `UPDATE stealth_notes_items
         SET encrypted_data = ?, iv = ?, version = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(targetVersion.encrypted_data, targetVersion.iv, newVersion, now, note_id, userId)
      .run();

    // Record new version snapshot
    const newVersionId = uuidv4();
    await db
      .prepare(
        `INSERT INTO stealth_notes_versions (id, note_id, version, encrypted_data, iv, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(newVersionId, note_id, newVersion, targetVersion.encrypted_data, targetVersion.iv, now)
      .run();

    // Audit log
    const auditId = uuidv4();
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const userAgent = req.headers.get('user-agent') || 'Browser Client';
    await db
      .prepare(
        `INSERT INTO stealth_notes_audit (id, user_id, workspace_id, note_id, action, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, 'version_restore', ?, ?, ?)`
      )
      .bind(
        auditId,
        userId,
        note.workspace_id,
        note_id,
        `Restored note from revision v${targetVersion.version} to v${newVersion}`,
        ip,
        userAgent
      )
      .run();

    return NextResponse.json({
      success: true,
      restored_to_version: newVersion,
      source_version: targetVersion.version,
      encrypted_data: targetVersion.encrypted_data,
      iv: targetVersion.iv
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to restore version' }, { status: 500 });
  }
}
