import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthNotesTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


function getWorkspaceId(req: NextRequest, userId: string): string {
  const wsParam = req.nextUrl.searchParams.get('workspace_id');
  if (wsParam) return wsParam;
  const wsCookie = req.cookies.get('stealth_active_workspace')?.value;
  if (wsCookie) return wsCookie;
  return `ws_default_${userId.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

// GET /api/notes/tags
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    const result: any = await db
      .prepare(
        `SELECT t.id, t.name, t.color, COUNT(it.note_id) as count
         FROM stealth_notes_tags t
         LEFT JOIN stealth_notes_item_tags it ON t.id = it.tag_id
         WHERE t.user_id = ? AND (t.workspace_id = ? OR t.workspace_id LIKE 'ws_default_%')
         GROUP BY t.id
         ORDER BY t.name ASC`
      )
      .bind(userId, workspaceId)
      .all();

    return NextResponse.json({ tags: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch tags' }, { status: 500 });
  }
}

// POST /api/notes/tags
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, color = '#111111' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Tag name is required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);
    const workspaceId = getWorkspaceId(req, userId);
    const cleanName = name.trim();

    // Check existing
    const existing: any = await db
      .prepare(`SELECT id FROM stealth_notes_tags WHERE user_id = ? AND workspace_id = ? AND name = ?`)
      .bind(userId, workspaceId, cleanName)
      .first();

    if (existing) {
      return NextResponse.json({ success: true, tag: existing });
    }

    const tagId = uuidv4();
    await db
      .prepare(`INSERT INTO stealth_notes_tags (id, user_id, workspace_id, name, color) VALUES (?, ?, ?, ?, ?)`)
      .bind(tagId, userId, workspaceId, cleanName, color)
      .run();

    return NextResponse.json({
      success: true,
      tag: { id: tagId, name: cleanName, color, count: 0 }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create tag' }, { status: 500 });
  }
}

// DELETE /api/notes/tags?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing tag id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    await db.prepare(`DELETE FROM stealth_notes_item_tags WHERE tag_id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM stealth_notes_tags WHERE id = ? AND user_id = ?`).bind(id, userId).run();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete tag' }, { status: 500 });
  }
}
