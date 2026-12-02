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

// GET /api/pass/categories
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
      SELECT c.id, c.name, c.icon, c.color, c.created_at,
             (SELECT COUNT(*) FROM stealth_pass_items WHERE category = c.name AND is_trashed = 0) as item_count
      FROM stealth_pass_categories c
      WHERE c.user_id = ? AND (c.workspace_id = ? OR c.workspace_id LIKE 'ws_default_%')
      ORDER BY c.name ASC
    `).bind(userId, workspaceId).all();

    return NextResponse.json({ categories: result.results || [] });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}

// POST /api/pass/categories: Create category
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, icon = 'tag', color = '#111111' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const trimmedName = name.trim();
    const db = getDb();
    await ensureStealthPassTables(db);
    const workspaceId = body.workspace_id || getWorkspaceId(req, userId);
    const catId = 'cat_' + uuidv4().replace(/-/g, '').substring(0, 16);

    await db.prepare(`
      INSERT INTO stealth_pass_categories (id, user_id, workspace_id, name, icon, color)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(catId, userId, workspaceId, trimmedName, icon, color).run();

    return NextResponse.json({
      success: true,
      category: { id: catId, user_id: userId, workspace_id: workspaceId, name: trimmedName, icon, color, item_count: 0 }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create category' },
      { status: 500 }
    );
  }
}

// PUT /api/pass/categories: Update category
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, name, icon, color } = body;

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'Category ID and name are required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    const oldCat: any = await db.prepare(`
      SELECT name FROM stealth_pass_categories WHERE id = ? AND user_id = ?
    `).bind(id, userId).first();

    const newName = name.trim();

    await db.prepare(`
      UPDATE stealth_pass_categories 
      SET name = ?, icon = COALESCE(?, icon), color = COALESCE(?, color)
      WHERE id = ? AND user_id = ?
    `).bind(newName, icon || null, color || null, id, userId).run();

    if (oldCat && oldCat.name !== newName) {
      await db.prepare(`
        UPDATE stealth_pass_items SET category = ? WHERE category = ? AND user_id = ?
      `).bind(newName, oldCat.name, userId).run();
    }

    return NextResponse.json({ success: true, message: 'Category updated' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update category' },
      { status: 500 }
    );
  }
}

// DELETE /api/pass/categories?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Category ID required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    const cat: any = await db.prepare(`
      SELECT name FROM stealth_pass_categories WHERE id = ? AND user_id = ?
    `).bind(id, userId).first();

    if (cat) {
      await db.prepare(`
        UPDATE stealth_pass_items SET category = 'secret' WHERE category = ? AND user_id = ?
      `).bind(cat.name, userId).run();
    }

    await db.prepare(`
      DELETE FROM stealth_pass_categories WHERE id = ? AND user_id = ?
    `).bind(id, userId).run();

    return NextResponse.json({ success: true, message: 'Category deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete category' },
      { status: 500 }
    );
  }
}
