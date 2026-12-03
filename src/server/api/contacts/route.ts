import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertContactsStorageQuota } from '@/lib/vaultQuota';
import { getDb, ensureStealthContactsTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


function getWorkspaceId(req: NextRequest, userId: string): string {
  const wsParam = req.nextUrl.searchParams.get('workspace_id');
  if (wsParam) return wsParam;
  const wsCookie = req.cookies.get('stealth_active_workspace')?.value;
  if (wsCookie) return wsCookie;
  return `ws_default_${userId.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

// GET /api/contacts?archived=0|1&trashed=0|1&organization=Zoho|Google|All&searchToken=...
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthContactsTables(db);
    const explicitWorkspaceId = req.nextUrl.searchParams.get('workspace_id');

    const { searchParams } = req.nextUrl;
    const isTrashed = searchParams.get('trashed') === '1' ? 1 : 0;
    const isArchived = searchParams.get('archived') === '1' ? 1 : 0;
    const organization = searchParams.get('organization');
    const searchToken = searchParams.get('searchToken');
    const birthdayOnly = searchParams.get('birthdayOnly') === '1';

    let query = `
      SELECT id, user_id, workspace_id, encrypted_data, iv, blind_tokens,
             organization, category, has_birthday, birthday_month, birthday_day,
             is_archived, is_trashed, created_at, updated_at
      FROM stealth_contacts
      WHERE user_id = ? AND is_trashed = ?
    `;
    const params: any[] = [userId, isTrashed];

    if (!isTrashed) {
      query += ` AND is_archived = ?`;
      params.push(isArchived);
    }

    if (explicitWorkspaceId) {
      query += ` AND (workspace_id = ? OR workspace_id LIKE 'ws_default_%')`;
      params.push(explicitWorkspaceId);
    }

    if (organization && organization !== 'All') {
      query += ` AND organization = ?`;
      params.push(organization);
    }

    if (birthdayOnly) {
      query += ` AND has_birthday = 1`;
    }

    if (searchToken) {
      query += ` AND blind_tokens LIKE ?`;
      params.push(`%${searchToken}%`);
    }

    query += ` ORDER BY updated_at DESC`;

    const result: any = await db.prepare(query).bind(...params).all();

    return NextResponse.json({ contacts: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch contacts' }, { status: 500 });
  }
}

// POST /api/contacts - create single or batch encrypted contacts
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const db = getDb();
    await ensureStealthContactsTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    // Support batch importing (e.g. from vCard or seed)
    const items = Array.isArray(body) ? body : [body];
    const contactsPayloadBytes = Buffer.byteLength(JSON.stringify(items), 'utf8');
    const quotaCheck = await assertContactsStorageQuota(db, userId, contactsPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }
    const created: any[] = [];

    for (const item of items) {
      const {
        encrypted_data,
        iv,
        blind_tokens = [],
        organization = 'Personal',
        category = 'General',
        dateOfBirth
      } = item;

      if (!encrypted_data || !iv) continue;

      let has_birthday = 0;
      let birthday_month = 0;
      let birthday_day = 0;

      if (dateOfBirth) {
        const parts = dateOfBirth.split('-');
        if (parts.length >= 3) {
          has_birthday = 1;
          birthday_month = parseInt(parts[1], 10);
          birthday_day = parseInt(parts[2], 10);
        }
      }

      const id = item.id || `ct_${uuidv4()}`;
      const tokenStr = Array.isArray(blind_tokens) ? blind_tokens.join(',') : '';

      await db.prepare(`
        INSERT INTO stealth_contacts (
          id, user_id, workspace_id, encrypted_data, iv, blind_tokens,
          organization, category, has_birthday, birthday_month, birthday_day,
          is_archived, is_trashed, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          encrypted_data = excluded.encrypted_data,
          iv = excluded.iv,
          blind_tokens = excluded.blind_tokens,
          organization = excluded.organization,
          category = excluded.category,
          has_birthday = excluded.has_birthday,
          birthday_month = excluded.birthday_month,
          birthday_day = excluded.birthday_day,
          updated_at = CURRENT_TIMESTAMP
      `).bind(
        id, userId, workspaceId, encrypted_data, iv, tokenStr,
        organization, category, has_birthday, birthday_month, birthday_day
      ).run();

      created.push({ id });
    }

    return NextResponse.json({ success: true, count: created.length, contacts: created });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create contact' }, { status: 500 });
  }
}

// PATCH /api/contacts - action: 'archive' | 'unarchive' | 'trash' | 'restore' | 'update'
export async function PATCH(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, action, encrypted_data, iv, blind_tokens, organization, category, dateOfBirth } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Missing contact id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthContactsTables(db);

    if (action === 'archive') {
      await db.prepare(`
        UPDATE stealth_contacts SET is_archived = 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();
    } else if (action === 'unarchive') {
      await db.prepare(`
        UPDATE stealth_contacts SET is_archived = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();
    } else if (action === 'trash') {
      await db.prepare(`
        UPDATE stealth_contacts SET is_trashed = 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();
    } else if (action === 'restore') {
      await db.prepare(`
        UPDATE stealth_contacts SET is_trashed = 0, is_archived = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(id, userId).run();
    } else if (action === 'update' && encrypted_data && iv) {
      let has_birthday = 0;
      let birthday_month = 0;
      let birthday_day = 0;

      if (dateOfBirth) {
        const parts = dateOfBirth.split('-');
        if (parts.length >= 3) {
          has_birthday = 1;
          birthday_month = parseInt(parts[1], 10);
          birthday_day = parseInt(parts[2], 10);
        }
      }

      const tokenStr = Array.isArray(blind_tokens) ? blind_tokens.join(',') : '';

      await db.prepare(`
        UPDATE stealth_contacts SET
          encrypted_data = ?,
          iv = ?,
          blind_tokens = ?,
          organization = COALESCE(?, organization),
          category = COALESCE(?, category),
          has_birthday = ?,
          birthday_month = ?,
          birthday_day = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).bind(
        encrypted_data, iv, tokenStr, organization, category,
        has_birthday, birthday_month, birthday_day, id, userId
      ).run();
    } else {
      return NextResponse.json({ error: 'Invalid action or missing parameters' }, { status: 400 });
    }

    return NextResponse.json({ success: true, id, action });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update contact' }, { status: 500 });
  }
}

// DELETE /api/contacts?id=... (purge forever) or ?action=empty_trash
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');
    const action = searchParams.get('action');

    const db = getDb();
    await ensureStealthContactsTables(db);

    if (action === 'empty_trash') {
      await db.prepare(`
        DELETE FROM stealth_contacts WHERE user_id = ? AND is_trashed = 1
      `).bind(userId).run();
      return NextResponse.json({ success: true, purged: 'trash' });
    }

    if (!id) {
      return NextResponse.json({ error: 'Missing contact id' }, { status: 400 });
    }

    await db.prepare(`
      DELETE FROM stealth_contacts WHERE id = ? AND user_id = ?
    `).bind(id, userId).run();

    return NextResponse.json({ success: true, deleted: id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete contact' }, { status: 500 });
  }
}
