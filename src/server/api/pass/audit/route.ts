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

// GET /api/pass/audit: Fetch audit logs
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
      SELECT a.id, a.user_id, a.workspace_id, a.item_id, a.action, a.details, a.ip_address, a.user_agent, a.created_at,
             i.title as item_title, i.category as item_category
      FROM stealth_pass_audit a
      LEFT JOIN stealth_pass_items i ON a.item_id = i.id
      WHERE a.user_id = ? AND (a.workspace_id = ? OR a.workspace_id LIKE 'ws_default_%')
      ORDER BY a.created_at DESC
      LIMIT 100
    `).bind(userId, workspaceId).all();

    const logs = (result.results || []).map((row: any) => {
      let parsedDetails = null;
      try {
        parsedDetails = row.details ? JSON.parse(row.details) : null;
      } catch {
        parsedDetails = row.details;
      }
      return {
        ...row,
        details: parsedDetails
      };
    });

    return NextResponse.json({ logs });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch audit log' },
      { status: 500 }
    );
  }
}

// POST /api/pass/audit: Record audit event
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, item_id = null, details = null } = body;

    if (!action) {
      return NextResponse.json({ error: 'Action is required' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthPassTables(db);
    const workspaceId = body.workspace_id || getWorkspaceId(req, userId);
    const auditId = 'audit_' + uuidv4().replace(/-/g, '').substring(0, 16);

    const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '127.0.0.1';
    const ua = req.headers.get('user-agent') || 'Browser';

    await db.prepare(`
      INSERT INTO stealth_pass_audit (id, user_id, workspace_id, item_id, action, details, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      auditId,
      userId,
      workspaceId,
      item_id,
      action,
      typeof details === 'object' ? JSON.stringify(details) : String(details || ''),
      ip,
      ua
    ).run();

    return NextResponse.json({ success: true, id: auditId });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to record audit event' },
      { status: 500 }
    );
  }
}
