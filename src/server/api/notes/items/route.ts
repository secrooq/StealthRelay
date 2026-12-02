import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertNotesStorageQuota } from '@/lib/vaultQuota';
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

// GET /api/notes/items?notebook_id=&favorite=1&trashed=0|1&tag=
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);

    const workspaceId = getWorkspaceId(req, userId);
    const { searchParams } = req.nextUrl;
    const notebookId = searchParams.get('notebook_id');
    const isFavorite = searchParams.get('favorite') === '1' ? 1 : null;
    const isTrashed = searchParams.get('trashed') === '1' ? 1 : 0;
    const isArchived = searchParams.get('archived') === '1' ? 1 : (searchParams.get('archived') === 'all' ? null : 0);
    const tag = searchParams.get('tag');

    let query = `
      SELECT n.id, n.user_id, n.workspace_id, n.notebook_id, n.title, n.encrypted_data, n.iv,
             n.key_version, n.is_favorite, n.is_trashed, n.trashed_at,
             n.is_archived, n.is_pinned, n.color, n.has_password, n.reminder_at,
             n.version, n.created_at, n.updated_at,
             nb.name as notebook_name
      FROM stealth_notes_items n
      LEFT JOIN stealth_notes_notebooks nb ON n.notebook_id = nb.id
      WHERE n.user_id = ? AND n.is_trashed = ?
    `;
    const params: any[] = [userId, isTrashed];

    if (isArchived !== null && !isTrashed) {
      query += ` AND n.is_archived = ?`;
      params.push(isArchived);
    }

    if (workspaceId) {
      query += ` AND (n.workspace_id = ? OR n.workspace_id LIKE 'ws_default_%')`;
      params.push(workspaceId);
    }

    if (notebookId && notebookId !== 'all') {
      query += ` AND n.notebook_id = ?`;
      params.push(notebookId);
    }

    if (isFavorite !== null) {
      query += ` AND n.is_favorite = 1`;
    }

    query += ` ORDER BY n.is_pinned DESC, n.is_favorite DESC, n.updated_at DESC`;

    const result: any = await db.prepare(query).bind(...params).all();
    const rawItems = result.results || [];

    // Fetch tags for items
    const itemsWithTags = await Promise.all(
      rawItems.map(async (item: any) => {
        try {
          const tagsResult: any = await db
            .prepare(
              `SELECT t.id, t.name, t.color
               FROM stealth_notes_tags t
               JOIN stealth_notes_item_tags it ON t.id = it.tag_id
               WHERE it.note_id = ?`
            )
            .bind(item.id)
            .all();
          return {
            ...item,
            tags: (tagsResult.results || []).map((t: any) => t.name)
          };
        } catch {
          return { ...item, tags: [] };
        }
      })
    );

    // If tag filter is specified, filter by tag name
    let filteredItems = itemsWithTags;
    if (tag && tag !== 'all') {
      filteredItems = itemsWithTags.filter((it: any) => it.tags.includes(tag));
    }

    return NextResponse.json({ notes: filteredItems });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch notes' }, { status: 500 });
  }
}

// POST /api/notes/items
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { 
      title, 
      encrypted_data, 
      iv, 
      notebook_id, 
      key_version = 1, 
      is_favorite = 0, 
      is_archived = 0,
      is_pinned = 0,
      color = '#FFFFFF',
      has_password = 0,
      reminder_at = null,
      tags = [] 
    } = body;

    if (!title || !encrypted_data || !iv) {
      return NextResponse.json(
        { error: 'Missing required encrypted fields: title, encrypted_data, iv' },
        { status: 400 }
      );
    }

    // Zero-knowledge metadata scrubbing: never store plaintext title alongside ciphertext in SQL
    const scrubbedTitle = encrypted_data ? '[Zero-Knowledge Encrypted]' : title;

    const db = getDb();
    await ensureStealthNotesTables(db);
    const notePayloadBytes = Buffer.byteLength(String(encrypted_data) + String(iv), 'utf8') + 128;
    const quotaCheck = await assertNotesStorageQuota(db, userId, notePayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }

    const workspaceId = getWorkspaceId(req, userId);
    const noteId = uuidv4();
    const now = new Date().toISOString();

    // 1. Insert note item
    await db
      .prepare(
        `INSERT INTO stealth_notes_items 
         (id, user_id, workspace_id, notebook_id, title, encrypted_data, iv, key_version, is_favorite, is_trashed, is_archived, is_pinned, color, has_password, reminder_at, version, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(
        noteId,
        userId,
        workspaceId,
        notebook_id || null,
        scrubbedTitle,
        encrypted_data,
        iv,
        key_version,
        is_favorite ? 1 : 0,
        is_archived ? 1 : 0,
        is_pinned ? 1 : 0,
        color || '#FFFFFF',
        has_password ? 1 : 0,
        reminder_at || null,
        now,
        now
      )
      .run();

    // 2. Insert initial version 1 snapshot
    const versionId = uuidv4();
    await db
      .prepare(
        `INSERT INTO stealth_notes_versions (id, note_id, version, encrypted_data, iv, created_at)
         VALUES (?, ?, 1, ?, ?, ?)`
      )
      .bind(versionId, noteId, encrypted_data, iv, now)
      .run();

    // 3. Handle tags
    if (Array.isArray(tags) && tags.length > 0) {
      for (const tagName of tags) {
        if (!tagName || !tagName.trim()) continue;
        const cleanName = tagName.trim();
        // Find or create tag
        let tagRecord: any = await db
          .prepare(`SELECT id FROM stealth_notes_tags WHERE user_id = ? AND workspace_id = ? AND name = ?`)
          .bind(userId, workspaceId, cleanName)
          .first();

        let tagId = tagRecord?.id;
        if (!tagId) {
          tagId = uuidv4();
          await db
            .prepare(`INSERT INTO stealth_notes_tags (id, user_id, workspace_id, name) VALUES (?, ?, ?, ?)`)
            .bind(tagId, userId, workspaceId, cleanName)
            .run();
        }

        await db
          .prepare(`INSERT OR IGNORE INTO stealth_notes_item_tags (note_id, tag_id) VALUES (?, ?)`)
          .bind(noteId, tagId)
          .run();
      }
    }

    // 4. Record audit log
    const auditId = uuidv4();
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const userAgent = req.headers.get('user-agent') || 'Browser Client';
    await db
      .prepare(
        `INSERT INTO stealth_notes_audit (id, user_id, workspace_id, note_id, action, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, 'create', 'Created encrypted note', ?, ?)`
      )
      .bind(auditId, userId, workspaceId, noteId, ip, userAgent)
      .run();

    return NextResponse.json({
      success: true,
      note: {
        id: noteId,
        title: scrubbedTitle,
        notebook_id,
        version: 1,
        created_at: now,
        updated_at: now
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create note' }, { status: 500 });
  }
}

// PUT /api/notes/items
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { 
      id, 
      title, 
      encrypted_data, 
      iv, 
      notebook_id, 
      is_favorite, 
      is_archived,
      is_pinned,
      color,
      has_password,
      reminder_at,
      tags 
    } = body;

    if (!id || !title || !encrypted_data || !iv) {
      return NextResponse.json({ error: 'Missing required note parameters' }, { status: 400 });
    }

    const scrubbedTitle = encrypted_data ? '[Zero-Knowledge Encrypted]' : title;

    const db = getDb();
    await ensureStealthNotesTables(db);

    const workspaceId = getWorkspaceId(req, userId);
    const existing: any = await db
      .prepare(`SELECT version, is_favorite, is_archived, is_pinned, color, has_password, reminder_at FROM stealth_notes_items WHERE id = ? AND user_id = ?`)
      .bind(id, userId)
      .first();

    if (!existing) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const newVersion = (existing.version || 1) + 1;
    const now = new Date().toISOString();

    // 1. Update note record
    await db
      .prepare(
        `UPDATE stealth_notes_items
         SET title = ?, encrypted_data = ?, iv = ?, notebook_id = ?, 
             is_favorite = COALESCE(?, is_favorite),
             is_archived = COALESCE(?, is_archived),
             is_pinned = COALESCE(?, is_pinned),
             color = COALESCE(?, color),
             has_password = COALESCE(?, has_password),
             reminder_at = ?,
             version = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(
        scrubbedTitle, 
        encrypted_data, 
        iv, 
        notebook_id ?? null, 
        is_favorite !== undefined ? (is_favorite ? 1 : 0) : null,
        is_archived !== undefined ? (is_archived ? 1 : 0) : null,
        is_pinned !== undefined ? (is_pinned ? 1 : 0) : null,
        color !== undefined ? color : null,
        has_password !== undefined ? (has_password ? 1 : 0) : null,
        reminder_at !== undefined ? reminder_at : (existing.reminder_at || null),
        newVersion, 
        now, 
        id, 
        userId
      )
      .run();

    // 2. Archive new version snapshot
    const versionId = uuidv4();
    await db
      .prepare(
        `INSERT INTO stealth_notes_versions (id, note_id, version, encrypted_data, iv, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(versionId, id, newVersion, encrypted_data, iv, now)
      .run();

    // 3. Update tags if provided
    if (Array.isArray(tags)) {
      await db.prepare(`DELETE FROM stealth_notes_item_tags WHERE note_id = ?`).bind(id).run();
      for (const tagName of tags) {
        if (!tagName || !tagName.trim()) continue;
        const cleanName = tagName.trim();
        let tagRecord: any = await db
          .prepare(`SELECT id FROM stealth_notes_tags WHERE user_id = ? AND workspace_id = ? AND name = ?`)
          .bind(userId, workspaceId, cleanName)
          .first();

        let tagId = tagRecord?.id;
        if (!tagId) {
          tagId = uuidv4();
          await db
            .prepare(`INSERT INTO stealth_notes_tags (id, user_id, workspace_id, name) VALUES (?, ?, ?, ?)`)
            .bind(tagId, userId, workspaceId, cleanName)
            .run();
        }

        await db
          .prepare(`INSERT OR IGNORE INTO stealth_notes_item_tags (note_id, tag_id) VALUES (?, ?)`)
          .bind(id, tagId)
          .run();
      }
    }

    // 4. Audit log
    const auditId = uuidv4();
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const userAgent = req.headers.get('user-agent') || 'Browser Client';
    await db
      .prepare(
        `INSERT INTO stealth_notes_audit (id, user_id, workspace_id, note_id, action, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, 'update', ?, ?, ?)`
      )
      .bind(auditId, userId, workspaceId, id, `Updated note to revision v${newVersion}`, ip, userAgent)
      .run();

    return NextResponse.json({ success: true, version: newVersion, updated_at: now });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update note' }, { status: 500 });
  }
}

// DELETE /api/notes/items?id=&permanent=0|1
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');
    const permanent = searchParams.get('permanent') === '1';

    if (!id) {
      return NextResponse.json({ error: 'Missing note id parameter' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthNotesTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    if (permanent) {
      // Permanent purge
      await db.prepare(`DELETE FROM stealth_notes_versions WHERE note_id = ?`).bind(id).run();
      await db.prepare(`DELETE FROM stealth_notes_item_tags WHERE note_id = ?`).bind(id).run();
      await db.prepare(`DELETE FROM stealth_notes_items WHERE id = ? AND user_id = ?`).bind(id, userId).run();
    } else {
      // Soft-delete to Trash
      const now = new Date().toISOString();
      await db
        .prepare(`UPDATE stealth_notes_items SET is_trashed = 1, trashed_at = ? WHERE id = ? AND user_id = ?`)
        .bind(now, id, userId)
        .run();
    }

    // Audit log
    const auditId = uuidv4();
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const userAgent = req.headers.get('user-agent') || 'Browser Client';
    await db
      .prepare(
        `INSERT INTO stealth_notes_audit (id, user_id, workspace_id, note_id, action, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        auditId,
        userId,
        workspaceId,
        id,
        permanent ? 'purge' : 'trash',
        permanent ? 'Permanently purged note and version history' : 'Soft-deleted note to trash',
        ip,
        userAgent
      )
      .run();

    return NextResponse.json({ success: true, permanent });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete note' }, { status: 500 });
  }
}
