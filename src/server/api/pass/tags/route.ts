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

// GET /api/pass/tags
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
      SELECT id, name, color, created_at
      FROM stealth_pass_tags
      WHERE user_id = ? AND (workspace_id = ? OR workspace_id LIKE 'ws_default_%')
      ORDER BY name ASC
    `).bind(userId, workspaceId).all();

    return NextResponse.json({ tags: result.results || [] });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch tags' },
      { status: 500 }
    );
  }
}

// POST /api/pass/tags: Create tag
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

    const trimmedName = name.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (!trimmedName) {
      return NextResponse.json({ error: 'Tag must contain alphanumeric characters' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);
    const workspaceId = body.workspace_id || getWorkspaceId(req, userId);
    const tagId = 'tag_' + uuidv4().replace(/-/g, '').substring(0, 16);

    await db.prepare(`
      INSERT INTO stealth_pass_tags (id, user_id, workspace_id, name, color)
      VALUES (?, ?, ?, ?, ?)
    `).bind(tagId, userId, workspaceId, trimmedName, color).run();

    return NextResponse.json({
      success: true,
      tag: { id: tagId, user_id: userId, workspace_id: workspaceId, name: trimmedName, color }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create tag' },
      { status: 500 }
    );
  }
}

// PUT /api/pass/tags: Rename tag
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, name, color } = body;

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'Tag ID and name are required' }, { status: 400 });
    }

    const trimmedName = name.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const db = getDb();
    await ensureStealthPassTables(db);

    await db.prepare(`
      UPDATE stealth_pass_tags 
      SET name = ?, color = COALESCE(?, color)
      WHERE id = ? AND user_id = ?
    `).bind(trimmedName, color || null, id, userId).run();

    return NextResponse.json({ success: true, message: 'Tag updated' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update tag' },
      { status: 500 }
    );
  }
}

// DELETE /api/pass/tags?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Tag ID required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    await db.prepare(`
      DELETE FROM stealth_pass_tags WHERE id = ? AND user_id = ?
    `).bind(id, userId).run();

    return NextResponse.json({ success: true, message: 'Tag deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete tag' },
      { status: 500 }
    );
  }
}
