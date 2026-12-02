import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getDb } from '@/lib/db';
import { logger } from '@/lib/logger';


async function ensurePreferencesSchema(db: any) {
  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id TEXT PRIMARY KEY,
        enforce_tls INTEGER DEFAULT 1,
        spam_filter INTEGER DEFAULT 1,
        primary_region TEXT DEFAULT 'US_EAST',
        ui_theme TEXT DEFAULT 'light',
        ui_font TEXT DEFAULT 'System',
        ui_density TEXT DEFAULT 'Comfortable',
        ui_reduce_motion INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
  } catch {}
  const alters = [
    `ALTER TABLE user_preferences ADD COLUMN ui_theme TEXT DEFAULT 'light'`,
    `ALTER TABLE user_preferences ADD COLUMN ui_font TEXT DEFAULT 'System'`,
    `ALTER TABLE user_preferences ADD COLUMN ui_density TEXT DEFAULT 'Comfortable'`,
    `ALTER TABLE user_preferences ADD COLUMN ui_reduce_motion INTEGER DEFAULT 0`,
  ];
  for (const sql of alters) {
    try {
      await db.prepare(sql).run();
    } catch {}
  }
}

export async function GET() {
  try {
    const session = await auth();
    const userId = session?.user?.email?.trim().toLowerCase();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = getDb();
    await ensurePreferencesSchema(db);
    const pref: any = await db
      .prepare(
        `SELECT enforce_tls, spam_filter, primary_region, ui_theme, ui_font, ui_density, ui_reduce_motion
         FROM user_preferences WHERE LOWER(user_id) = ? LIMIT 1`
      )
      .bind(userId)
      .first();

    return NextResponse.json({
      enforce_tls: pref?.enforce_tls ?? 1,
      spam_filter: pref?.spam_filter ?? 1,
      primary_region: pref?.primary_region || 'US_EAST',
      ui_theme: pref?.ui_theme || 'light',
      ui_font: pref?.ui_font || 'System',
      ui_density: pref?.ui_density || 'Comfortable',
      ui_reduce_motion: pref?.ui_reduce_motion === 1,
    });
  } catch (error: any) {
    logger.error('[PREFERENCES_GET_ERROR]', error);
    return NextResponse.json({ error: 'Database failure' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.email?.trim().toLowerCase();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const db = getDb();
    await ensurePreferencesSchema(db);

    const existing: any = await db
      .prepare(`SELECT * FROM user_preferences WHERE LOWER(user_id) = ? LIMIT 1`)
      .bind(userId)
      .first();

    const enforceTls = typeof body.enforce_tls !== 'undefined' ? (body.enforce_tls ? 1 : 0) : (existing?.enforce_tls ?? 1);
    const spamFilter = typeof body.spam_filter !== 'undefined' ? (body.spam_filter ? 1 : 0) : (existing?.spam_filter ?? 1);
    const primaryRegion = typeof body.primary_region === 'string'
      ? (body.primary_region === 'EU_WEST' ? 'EU_WEST' : 'US_EAST')
      : (existing?.primary_region || 'US_EAST');

    const uiTheme = ['light', 'dark', 'system'].includes(body.ui_theme)
      ? body.ui_theme
      : (existing?.ui_theme || 'light');
    const uiFont = ['System', 'Inter', 'Mono'].includes(body.ui_font)
      ? body.ui_font
      : (existing?.ui_font || 'System');
    const uiDensity = ['Comfortable', 'Compact'].includes(body.ui_density)
      ? body.ui_density
      : (existing?.ui_density || 'Comfortable');
    const uiReduceMotion = typeof body.ui_reduce_motion !== 'undefined'
      ? (body.ui_reduce_motion ? 1 : 0)
      : (existing?.ui_reduce_motion ?? 0);

    await db
      .prepare(`
        INSERT INTO user_preferences (user_id, enforce_tls, spam_filter, primary_region, ui_theme, ui_font, ui_density, ui_reduce_motion, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          enforce_tls = excluded.enforce_tls,
          spam_filter = excluded.spam_filter,
          primary_region = excluded.primary_region,
          ui_theme = excluded.ui_theme,
          ui_font = excluded.ui_font,
          ui_density = excluded.ui_density,
          ui_reduce_motion = excluded.ui_reduce_motion,
          updated_at = CURRENT_TIMESTAMP
      `)
      .bind(userId, enforceTls, spamFilter, primaryRegion, uiTheme, uiFont, uiDensity, uiReduceMotion)
      .run();

    return NextResponse.json({
      success: true,
      preferences: {
        enforce_tls: enforceTls,
        spam_filter: spamFilter,
        primary_region: primaryRegion,
        ui_theme: uiTheme,
        ui_font: uiFont,
        ui_density: uiDensity,
        ui_reduce_motion: uiReduceMotion === 1,
      },
    });
  } catch (error: any) {
    logger.error('[PREFERENCES_POST_ERROR]', error);
    return NextResponse.json({ error: 'Failed to update preferences' }, { status: 500 });
  }
}
