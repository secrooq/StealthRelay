import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertPassStorageQuota } from '@/lib/vaultQuota';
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

// GET /api/pass/items?category=&folder_id=&trashed=0|1&workspace_id=
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    const workspaceId = getWorkspaceId(req, userId);
    const { searchParams } = req.nextUrl;
    const category = searchParams.get('category');
    const folderId = searchParams.get('folder_id');
    const isTrashed = searchParams.get('trashed') === '1' ? 1 : 0;

    let query = `
      SELECT id, user_id, workspace_id, category, folder_id, title, encrypted_data, iv,
             key_version, favorite, is_trashed, trashed_at, created_at, updated_at
      FROM stealth_pass_items
      WHERE user_id = ? AND is_trashed = ?
    `;
    const params: any[] = [userId, isTrashed];

    if (workspaceId) {
      query += ` AND (workspace_id = ? OR workspace_id LIKE 'ws_default_%')`;
      params.push(workspaceId);
    }

    if (category && category !== 'all') {
      query += ` AND category = ?`;
      params.push(category);
    }

    if (folderId) {
      query += ` AND folder_id = ?`;
      params.push(folderId);
    }

    query += ` ORDER BY favorite DESC, updated_at DESC`;

    const result: any = await db.prepare(query).bind(...params).all();
    const items = result.results || [];

    return NextResponse.json({ items, count: items.length });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch vault items' },
      { status: 500 }
    );
  }
}

// POST /api/pass/items: Create new encrypted item
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      title,
      category,
      folder_id = null,
      encrypted_data,
      iv,
      key_version = 1,
      favorite = 0
    } = body;

    if (!title || !category || !encrypted_data || !iv) {
      return NextResponse.json(
        { error: 'Missing required item fields (title, category, encrypted_data, iv)' },
        { status: 400 }
      );
    }

    const BLOCKED_JUNK_REGEX = /^(ss|sdsd|2323|asdf|test|xxx|123|abc|qwerty|foo|bar)$/i;
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2 || BLOCKED_JUNK_REGEX.test(cleanTitle)) {
      return NextResponse.json(
        { error: 'Invalid or placeholder title. Title must be at least 2 characters and cannot be placeholder test data.' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthPassTables(db);
    const passPayloadBytes = Buffer.byteLength(String(encrypted_data) + String(iv), 'utf8') + 128;
    const quotaCheck = await assertPassStorageQuota(db, userId, passPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }

    const workspaceId = body.workspace_id || getWorkspaceId(req, userId);
    const itemId = 'pass_' + uuidv4().replace(/-/g, '').substring(0, 16);

    await db.prepare(`
      INSERT INTO stealth_pass_items (
        id, user_id, workspace_id, category, folder_id, title,
        encrypted_data, iv, key_version, favorite, is_trashed, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(
      itemId,
      userId,
      workspaceId,
      category,
      folder_id,
      title,
      encrypted_data,
      iv,
      key_version,
      favorite ? 1 : 0
    ).run();

    // Auto-record audit log
    try {
      await db.prepare(`
        INSERT INTO stealth_pass_audit (id, user_id, workspace_id, item_id, action, details, ip_address, user_agent)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        'audit_' + uuidv4().replace(/-/g, '').substring(0, 16),
        userId,
        workspaceId,
        itemId,
        'create',
        JSON.stringify({ category, title }),
        req.headers.get('cf-connecting-ip') || '127.0.0.1',
        req.headers.get('user-agent') || 'Browser'
      ).run();
    } catch {}

    return NextResponse.json({
      success: true,
      item: {
        id: itemId,
        user_id: userId,
        workspace_id: workspaceId,
        category,
        folder_id,
        title,
        encrypted_data,
        iv,
        key_version,
        favorite: favorite ? 1 : 0,
        is_trashed: 0
      }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create item' },
      { status: 500 }
    );
  }
}

// PUT /api/pass/items: Update encrypted data, toggle favorite, soft-delete to trash, restore
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, action } = body;

    if (!id) {
      return NextResponse.json({ error: 'Item ID is required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    if (action === 'trash') {
      await db.prepare(`
        UPDATE stealth_pass_items
        SET is_trashed = 1, trashed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();

      return NextResponse.json({ success: true, message: 'Item moved to trash' });
    }

    if (action === 'restore') {
      await db.prepare(`
        UPDATE stealth_pass_items
        SET is_trashed = 0, trashed_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();

      return NextResponse.json({ success: true, message: 'Item restored from trash' });
    }

    if (action === 'toggle_favorite') {
      await db.prepare(`
        UPDATE stealth_pass_items
        SET favorite = CASE WHEN favorite = 1 THEN 0 ELSE 1 END, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();

      return NextResponse.json({ success: true, message: 'Favorite toggled' });
    }

    // Full item update
    const { title, category, folder_id, encrypted_data, iv, favorite } = body;

    if (title) {
      const cleanTitle = title.trim();
      const BLOCKED_JUNK_REGEX = /^(ss|sdsd|2323|asdf|test|xxx|123|abc|qwerty|foo|bar)$/i;
      if (cleanTitle.length < 2 || BLOCKED_JUNK_REGEX.test(cleanTitle)) {
        return NextResponse.json(
          { error: 'Invalid or placeholder title. Title must be at least 2 characters and cannot be placeholder test data.' },
          { status: 400 }
        );
      }
    }
    await db.prepare(`
      UPDATE stealth_pass_items
      SET title = COALESCE(?, title),
          category = COALESCE(?, category),
          folder_id = ?,
          encrypted_data = COALESCE(?, encrypted_data),
          iv = COALESCE(?, iv),
          favorite = COALESCE(?, favorite),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `).bind(
      title,
      category,
      folder_id,
      encrypted_data,
      iv,
      favorite !== undefined ? (favorite ? 1 : 0) : null,
      id,
      userId
    ).run();

    return NextResponse.json({ success: true, message: 'Item updated successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update item' },
      { status: 500 }
    );
  }
}

// DELETE /api/pass/items: Permanently wipe item
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);

    await db.prepare(`
      DELETE FROM stealth_pass_items
      WHERE id = ? AND user_id = ?
    `).bind(id, userId).run();

    return NextResponse.json({ success: true, message: 'Item permanently deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete item' },
      { status: 500 }
    );
  }
}
