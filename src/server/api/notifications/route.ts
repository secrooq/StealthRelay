import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


export type NotificationCategory = 'update' | 'offer' | 'announcement' | 'security';

async function ensureNotificationsTables(db: any) {
  await db.exec?.(`
    CREATE TABLE IF NOT EXISTS system_notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'announcement',
      target_plan TEXT NOT NULL DEFAULT 'ALL',
      target_user TEXT DEFAULT NULL,
      cta_label TEXT,
      cta_url TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_by TEXT DEFAULT 'admin@stealthrelay.com',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS user_notification_reads (
      user_id TEXT NOT NULL,
      notification_id TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 1,
      is_dismissed INTEGER NOT NULL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, notification_id)
    );
  `);
  try {
    await db.exec?.(`ALTER TABLE system_notifications ADD COLUMN target_user TEXT DEFAULT NULL;`);
  } catch {}

  // Seed initial professional platform notifications if table is empty
  const countRow: any = await db
    .prepare(`SELECT COUNT(*) as cnt FROM system_notifications`)
    .first()
    .catch(() => ({ cnt: 0 }));

  if (!countRow || Number(countRow.cnt) === 0) {
    await db
      .prepare(
        `INSERT INTO system_notifications (id, title, message, category, target_plan, cta_label, cta_url, is_pinned, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      )
      .bind(
        'notif_welcome_pqc_1024',
        'Unified Stealth Vault & ML-KEM-1024 Active',
        'All StealthRelay products now share your unified encrypted storage pool with NIST FIPS 203 ML-KEM-1024 & GF(2^8) Shamir protection.',
        'update',
        'ALL',
        'Open Stealth Vault',
        '/stealthvault',
        1,
        'admin@stealthrelay.com'
      )
      .run()
      .catch(() => {});

    await db
      .prepare(
        `INSERT INTO system_notifications (id, title, message, category, target_plan, cta_label, cta_url, is_pinned, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      )
      .bind(
        'notif_storage_upgrade_offer',
        'Expand Your Collective Workspace Storage Pool',
        'Need additional multi-workspace capacity for large encrypted archives and meeting recordings? Upgrade your workspace storage tier anytime with zero downtime.',
        'offer',
        'ALL',
        'View Plans',
        '/pricing',
        0,
        'admin@stealthrelay.com'
      )
      .run()
      .catch(() => {});
  }
}

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    await ensureNotificationsTables(db);

    const userId = ((await resolveAuthorizedUser(req)) || '').trim().toLowerCase();
    const showAllForAdmin = req.nextUrl.searchParams.get('all') === '1';
    if (!userId && !showAllForAdmin) {
      return NextResponse.json({ notifications: [], unreadCount: 0 });
    }

    const rowsRes: any = showAllForAdmin
      ? await db
          .prepare(
            `SELECT n.id, n.title, n.message, n.category, n.target_plan, n.target_user, n.cta_label, n.cta_url,
                    n.is_pinned, n.created_by, n.created_at,
                    COALESCE(r.is_read, 0) as is_read,
                    COALESCE(r.is_dismissed, 0) as is_dismissed
             FROM system_notifications n
             LEFT JOIN user_notification_reads r
               ON n.id = r.notification_id AND r.user_id = ?
             ORDER BY n.is_pinned DESC, n.created_at DESC
             LIMIT 100`
          )
          .bind(userId)
          .all()
      : await db
          .prepare(
            `SELECT n.id, n.title, n.message, n.category, n.target_plan, n.target_user, n.cta_label, n.cta_url,
                    n.is_pinned, n.created_by, n.created_at,
                    COALESCE(r.is_read, 0) as is_read,
                    COALESCE(r.is_dismissed, 0) as is_dismissed
             FROM system_notifications n
             LEFT JOIN user_notification_reads r
               ON n.id = r.notification_id AND r.user_id = ?
             WHERE n.target_user IS NULL OR n.target_user = '' OR LOWER(n.target_user) = ?
             ORDER BY n.is_pinned DESC, n.created_at DESC
             LIMIT 50`
          )
          .bind(userId, userId)
          .all();

    const notifications = (rowsRes?.results || []).map((row: any) => ({
      id: String(row.id),
      title: String(row.title),
      message: String(row.message),
      category: (row.category || 'announcement') as NotificationCategory,
      targetPlan: String(row.target_plan || 'ALL'),
      targetUser: row.target_user ? String(row.target_user) : null,
      ctaLabel: row.cta_label ? String(row.cta_label) : null,
      ctaUrl: row.cta_url ? String(row.cta_url) : null,
      isPinned: Number(row.is_pinned) === 1,
      createdBy: String(row.created_by || 'Admin'),
      createdAt: String(row.created_at || new Date().toISOString()),
      isRead: Number(row.is_read) === 1,
      isDismissed: Number(row.is_dismissed) === 1,
    }));

    const unreadCount = notifications.filter((n: any) => !n.isRead && !n.isDismissed).length;

    return NextResponse.json({
      notifications,
      unreadCount,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to load notifications', notifications: [], unreadCount: 0 },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    await ensureNotificationsTables(db);

    const authUser = await resolveAuthorizedUser(req);
    const userId = (authUser || 'info@stealthrelay.com').trim().toLowerCase();
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'create';

    if (action === 'mark_read') {
      const notificationId = String(body.notificationId || '');
      if (!notificationId) {
        return NextResponse.json({ error: 'notificationId required' }, { status: 400 });
      }
      await db
        .prepare(
          `INSERT INTO user_notification_reads (user_id, notification_id, is_read, is_dismissed, updated_at)
           VALUES (?, ?, 1, 0, CURRENT_TIMESTAMP)
           ON CONFLICT(user_id, notification_id) DO UPDATE SET
             is_read = 1,
             updated_at = CURRENT_TIMESTAMP`
        )
        .bind(userId, notificationId)
        .run();
      return NextResponse.json({ success: true });
    }

    if (action === 'dismiss') {
      const notificationId = String(body.notificationId || '');
      if (!notificationId) {
        return NextResponse.json({ error: 'notificationId required' }, { status: 400 });
      }
      await db
        .prepare(
          `INSERT INTO user_notification_reads (user_id, notification_id, is_read, is_dismissed, updated_at)
           VALUES (?, ?, 1, 1, CURRENT_TIMESTAMP)
           ON CONFLICT(user_id, notification_id) DO UPDATE SET
             is_read = 1,
             is_dismissed = 1,
             updated_at = CURRENT_TIMESTAMP`
        )
        .bind(userId, notificationId)
        .run();
      return NextResponse.json({ success: true });
    }

    if (action === 'mark_all_read') {
      const allNotifs: any = await db.prepare(`SELECT id FROM system_notifications`).all();
      for (const n of allNotifs?.results || []) {
        await db
          .prepare(
            `INSERT INTO user_notification_reads (user_id, notification_id, is_read, is_dismissed, updated_at)
             VALUES (?, ?, 1, 0, CURRENT_TIMESTAMP)
             ON CONFLICT(user_id, notification_id) DO UPDATE SET
               is_read = 1,
               updated_at = CURRENT_TIMESTAMP`
          )
          .bind(userId, n.id)
          .run();
      }
      return NextResponse.json({ success: true });
    }

    // Create broadcast or targeted user notification (from Admin Dashboard)
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    const category = ['update', 'offer', 'announcement', 'security'].includes(body.category)
      ? body.category
      : 'announcement';
    const targetPlan = String(body.targetPlan || 'ALL').trim().toUpperCase();
    const targetUser = body.targetUser ? String(body.targetUser).trim().toLowerCase() : null;
    const ctaLabel = body.ctaLabel ? String(body.ctaLabel).trim() : null;
    const ctaUrl = body.ctaUrl ? String(body.ctaUrl).trim() : null;
    const isPinned = body.isPinned ? 1 : 0;

    if (!title || !message) {
      return NextResponse.json({ error: 'Title and message are required' }, { status: 400 });
    }

    const id = 'notif_' + uuidv4().replace(/-/g, '').substring(0, 14);
    await db
      .prepare(
        `INSERT INTO system_notifications (
           id, title, message, category, target_plan, target_user, cta_label, cta_url, is_pinned, created_by, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      )
      .bind(id, title, message, category, targetPlan, targetUser, ctaLabel, ctaUrl, isPinned, userId)
      .run();

    return NextResponse.json({
      success: true,
      notification: {
        id,
        title,
        message,
        category,
        targetPlan,
        targetUser,
        ctaLabel,
        ctaUrl,
        isPinned: Boolean(isPinned),
        createdBy: userId,
        createdAt: new Date().toISOString(),
        isRead: false,
        isDismissed: false,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to process notification' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const db = getDb();
    await ensureNotificationsTables(db);
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Notification ID required' }, { status: 400 });
    }
    await db.prepare(`DELETE FROM system_notifications WHERE id = ?`).bind(id).run();
    await db.prepare(`DELETE FROM user_notification_reads WHERE notification_id = ?`).bind(id).run();
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete notification' }, { status: 500 });
  }
}
