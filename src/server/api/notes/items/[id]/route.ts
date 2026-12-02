import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthNotesTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// GET /api/notes/items/[id]
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const db = getDb();
    await ensureStealthNotesTables(db);

    const note: any = await db
      .prepare(
        `SELECT n.*, nb.name as notebook_name
         FROM stealth_notes_items n
         LEFT JOIN stealth_notes_notebooks nb ON n.notebook_id = nb.id
         WHERE n.id = ? AND n.user_id = ?`
      )
      .bind(id, userId)
      .first();

    if (!note) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    // Fetch versions
    const versionsResult: any = await db
      .prepare(
        `SELECT id, version, encrypted_data, iv, created_at
         FROM stealth_notes_versions
         WHERE note_id = ?
         ORDER BY version DESC`
      )
      .bind(id)
      .all();

    // Fetch tags
    const tagsResult: any = await db
      .prepare(
        `SELECT t.name
         FROM stealth_notes_tags t
         JOIN stealth_notes_item_tags it ON t.id = it.tag_id
         WHERE it.note_id = ?`
      )
      .bind(id)
      .all();

    return NextResponse.json({
      note: {
        ...note,
        title: note.encrypted_data ? '[Zero-Knowledge Encrypted]' : note.title,
        tags: (tagsResult.results || []).map((t: any) => t.name),
        versions: versionsResult.results || []
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch note' }, { status: 500 });
  }
}

// PATCH /api/notes/items/[id] (toggle favorite, restore from trash, change notebook)
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const { action, notebook_id, is_favorite, color, reminder_at } = body;

    const db = getDb();
    await ensureStealthNotesTables(db);
    const now = new Date().toISOString();

    if (action === 'toggle_favorite') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'toggle_favorite' });
    }

    if (action === 'toggle_pin') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'toggle_pin' });
    }

    if (action === 'toggle_archive') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET is_archived = CASE WHEN is_archived = 1 THEN 0 ELSE 1 END, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'toggle_archive' });
    }

    if (action === 'set_color') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET color = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(color || '#FFFFFF', now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'set_color' });
    }

    if (action === 'set_reminder') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET reminder_at = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(reminder_at || null, now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'set_reminder' });
    }

    if (action === 'restore') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET is_trashed = 0, trashed_at = NULL, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'restore' });
    }

    if (action === 'move_notebook') {
      await db
        .prepare(
          `UPDATE stealth_notes_items
           SET notebook_id = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(notebook_id || null, now, id, userId)
        .run();
      return NextResponse.json({ success: true, action: 'move_notebook' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update note' }, { status: 500 });
  }
}
