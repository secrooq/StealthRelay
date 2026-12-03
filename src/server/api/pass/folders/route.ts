import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthPassTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


function getWorkspaceId(req: NextRequest, userId: string): string {
  const wsParam = req.nextUrl.searchParams.get('workspace_id');
  if (wsParam) return wsParam;
  const wsCookie = req.cookies.get('stealth_active_workspace')?.value;
  if (wsCookie) return wsCookie;
  return `ws_default_${userId.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

// GET /api/pass/folders
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    const result: any = await db.prepare(`
      SELECT f.id, f.name, f.icon, f.created_at,
             (SELECT COUNT(*) FROM stealth_pass_items WHERE folder_id = f.id AND is_trashed = 0) as item_count
      FROM stealth_pass_folders f
      WHERE f.user_id = ? AND (f.workspace_id = ? OR f.workspace_id LIKE 'ws_default_%')
      ORDER BY f.name ASC
    `).bind(userId, workspaceId).all();

    return NextResponse.json({ folders: result.results || [] });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch folders' },
      { status: 500 }
    );
  }
}

// POST /api/pass/folders: Create folder
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, icon = 'folder' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Folder name is required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);
    const workspaceId = body.workspace_id || getWorkspaceId(req, userId);
    const folderId = 'fld_' + uuidv4().replace(/-/g, '').substring(0, 16);

    await db.prepare(`
      INSERT INTO stealth_pass_folders (id, user_id, workspace_id, name, icon)
      VALUES (?, ?, ?, ?, ?)
    `).bind(folderId, userId, workspaceId, name.trim(), icon).run();

    return NextResponse.json({
      success: true,
      folder: { id: folderId, user_id: userId, workspace_id: workspaceId, name: name.trim(), icon, item_count: 0 }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create folder' },
      { status: 500 }
    );
  }
}

// PUT /api/pass/folders: Edit/Rename folder
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, name, icon } = body;

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'Folder ID and name are required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    await db.prepare(`
      UPDATE stealth_pass_folders 
      SET name = ?, icon = COALESCE(?, icon)
      WHERE id = ? AND user_id = ?
    `).bind(name.trim(), icon || null, id, userId).run();

    return NextResponse.json({ success: true, message: 'Folder updated' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update folder' },
      { status: 500 }
    );
  }
}

// DELETE /api/pass/folders?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Folder ID required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    // Unassign folder from items first
    await db.prepare(`
      UPDATE stealth_pass_items SET folder_id = NULL WHERE folder_id = ? AND user_id = ?
    `).bind(id, userId).run();

    // Delete folder
    await db.prepare(`
      DELETE FROM stealth_pass_folders WHERE id = ? AND user_id = ?
    `).bind(id, userId).run();

    return NextResponse.json({ success: true, message: 'Folder deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete folder' },
      { status: 500 }
    );
  }
}
