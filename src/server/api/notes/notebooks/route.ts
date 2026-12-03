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

// GET /api/notes/notebooks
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
        `SELECT nb.id, nb.name, nb.icon, nb.color, nb.created_at,
                COUNT(n.id) as note_count
         FROM stealth_notes_notebooks nb
         LEFT JOIN stealth_notes_items n ON nb.id = n.notebook_id AND n.is_trashed = 0
         WHERE nb.user_id = ? AND (nb.workspace_id = ? OR nb.workspace_id LIKE 'ws_default_%')
         GROUP BY nb.id
         ORDER BY nb.name ASC`
      )
      .bind(userId, workspaceId)
      .all();

    return NextResponse.json({ notebooks: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch notebooks' }, { status: 500 });
  }
}

// POST /api/notes/notebooks
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, icon = 'book', color = '#111111' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Notebook name is required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);
    const workspaceId = getWorkspaceId(req, userId);
    const notebookId = uuidv4();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO stealth_notes_notebooks (id, user_id, workspace_id, name, icon, color, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(notebookId, userId, workspaceId, name.trim(), icon, color, now)
      .run();

    return NextResponse.json({
      success: true,
      notebook: {
        id: notebookId,
        name: name.trim(),
        icon,
        color,
        note_count: 0,
        created_at: now
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create notebook' }, { status: 500 });
  }
}

// PUT /api/notes/notebooks
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, name, icon, color } = body;

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'Notebook id and name are required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    await db
      .prepare(
        `UPDATE stealth_notes_notebooks
         SET name = ?, icon = COALESCE(?, icon), color = COALESCE(?, color)
         WHERE id = ? AND user_id = ?`
      )
      .bind(name.trim(), icon ?? null, color ?? null, id, userId)
      .run();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update notebook' }, { status: 500 });
  }
}

// DELETE /api/notes/notebooks?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing notebook id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    // Unfile notes in this notebook
    await db.prepare(`UPDATE stealth_notes_items SET notebook_id = NULL WHERE notebook_id = ? AND user_id = ?`).bind(id, userId).run();

    // Delete notebook
    await db.prepare(`DELETE FROM stealth_notes_notebooks WHERE id = ? AND user_id = ?`).bind(id, userId).run();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete notebook' }, { status: 500 });
  }
}
