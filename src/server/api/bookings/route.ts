import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertBookingsQuota } from '@/lib/vaultQuota';
import { getDb, ensureStealthBookingsTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


function getWorkspaceId(req: NextRequest, userId: string): string {
  const wsParam = req.nextUrl.searchParams.get('workspace_id');
  if (wsParam) return wsParam;
  const wsCookie = req.cookies.get('stealth_active_workspace')?.value;
  if (wsCookie) return wsCookie;
  return `ws_default_${userId.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

// GET /api/bookings?type=event_type|appointment|schedule|staff&searchToken=...
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthBookingsTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    const { searchParams } = req.nextUrl;
    const itemType = searchParams.get('type');
    const status = searchParams.get('status');
    const searchToken = searchParams.get('searchToken');

    let query = `
      SELECT id, user_id, workspace_id, item_type, encrypted_data, iv, blind_tokens,
             status, start_time, end_time, is_archived, created_at, updated_at
      FROM stealth_bookings_items
      WHERE user_id = ? AND is_archived = 0
    `;
    const params: any[] = [userId];

    if (workspaceId) {
      query += ` AND (workspace_id = ? OR workspace_id LIKE 'ws_default_%')`;
      params.push(workspaceId);
    }

    if (itemType) {
      query += ` AND item_type = ?`;
      params.push(itemType);
    }

    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }

    if (searchToken) {
      query += ` AND blind_tokens LIKE ?`;
      params.push(`%${searchToken}%`);
    }

    query += ` ORDER BY created_at DESC`;

    const result: any = await db.prepare(query).bind(...params).all();
    const rows = result?.results || [];

    return NextResponse.json({ success: true, items: rows });
  } catch (err: any) {
    console.error('[/api/bookings GET error]', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

// POST /api/bookings (Batch create or single create)
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const db = getDb();
    const bookingsPayloadBytes = Buffer.byteLength(JSON.stringify(body || {}), 'utf8');
    const quotaCheck = await assertBookingsQuota(db, userId, bookingsPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }
    await ensureStealthBookingsTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    // Support single item or batch items
    const items = Array.isArray(body.items) ? body.items : [body];

    const insertedIds: string[] = [];

    for (const item of items) {
      const id = item.id || `sb_${uuidv4()}`;
      const itemType = item.itemType || item.item_type || 'appointment';
      const encryptedData = item.encryptedData || item.encrypted_data || '';
      const iv = item.iv || '';
      const blindTokens = Array.isArray(item.blindTokens)
        ? JSON.stringify(item.blindTokens)
        : (item.blind_tokens || '[]');
      const status = item.status || 'active';
      const startTime = item.startTime || item.start_time || null;
      const endTime = item.endTime || item.end_time || null;

      const query = `
        INSERT INTO stealth_bookings_items (
          id, user_id, workspace_id, item_type, encrypted_data, iv, blind_tokens,
          status, start_time, end_time, is_archived, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          encrypted_data = excluded.encrypted_data,
          iv = excluded.iv,
          blind_tokens = excluded.blind_tokens,
          status = excluded.status,
          start_time = excluded.start_time,
          end_time = excluded.end_time,
          updated_at = CURRENT_TIMESTAMP
      `;

      await db.prepare(query).bind(
        id,
        userId,
        workspaceId,
        itemType,
        encryptedData,
        iv,
        blindTokens,
        status,
        startTime,
        endTime
      ).run();

      insertedIds.push(id);
    }

    return NextResponse.json({ success: true, count: insertedIds.length, ids: insertedIds });
  } catch (err: any) {
    console.error('[/api/bookings POST error]', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

// PUT /api/bookings (Update)
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, encryptedData, iv, blindTokens, status, startTime, endTime } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing item ID' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthBookingsTables(db);

    const tokensStr = Array.isArray(blindTokens) ? JSON.stringify(blindTokens) : undefined;

    let query = `UPDATE stealth_bookings_items SET updated_at = CURRENT_TIMESTAMP`;
    const params: any[] = [];

    if (encryptedData !== undefined) {
      query += `, encrypted_data = ?`;
      params.push(encryptedData);
    }
    if (iv !== undefined) {
      query += `, iv = ?`;
      params.push(iv);
    }
    if (tokensStr !== undefined) {
      query += `, blind_tokens = ?`;
      params.push(tokensStr);
    }
    if (status !== undefined) {
      query += `, status = ?`;
      params.push(status);
    }
    if (startTime !== undefined) {
      query += `, start_time = ?`;
      params.push(startTime);
    }
    if (endTime !== undefined) {
      query += `, end_time = ?`;
      params.push(endTime);
    }

    query += ` WHERE id = ? AND user_id = ?`;
    params.push(id, userId);

    await db.prepare(query).bind(...params).run();

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    console.error('[/api/bookings PUT error]', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE /api/bookings?id=... (Hard delete or reset)
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');
    const reset = searchParams.get('reset') === '1';

    const db = getDb();
    await ensureStealthBookingsTables(db);

    if (reset) {
      await db.prepare(`DELETE FROM stealth_bookings_items WHERE user_id = ?`).bind(userId).run();
      return NextResponse.json({ success: true, message: 'All bookings items cleared' });
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing ID' }, { status: 400 });
    }

    await db.prepare(`DELETE FROM stealth_bookings_items WHERE id = ? AND user_id = ?`).bind(id, userId).run();

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    console.error('[/api/bookings DELETE error]', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
