import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCrmTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// GET /api/crm/audit - Retrieve encrypted audit timeline events
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const companyId = searchParams.get('companyId');
    const dealId = searchParams.get('dealId');
    const eventTypeHmac = searchParams.get('eventTypeHmac');

    const db = getDb();
    await ensureStealthCrmTables(db);

    let query = `
      SELECT a.id, a.company_id, a.deal_id, a.encrypted_event, a.event_type_hmac, a.hmac, a.timestamp, a.created_at
      FROM crm_audit a
      JOIN crm_companies c ON c.id = a.company_id
      WHERE c.owner_id = ?
    `;
    const params: any[] = [userId];

    if (companyId) {
      query += ` AND a.company_id = ?`;
      params.push(companyId);
    }
    if (dealId) {
      query += ` AND a.deal_id = ?`;
      params.push(dealId);
    }
    if (eventTypeHmac) {
      query += ` AND a.event_type_hmac = ?`;
      params.push(eventTypeHmac);
    }

    query += ` ORDER BY a.timestamp DESC LIMIT 100`;

    const rows = await db.prepare(query).bind(...params).all();
    const events = rows.results || [];

    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to retrieve audit log' }, { status: 500 });
  }
}

// POST /api/crm/audit - Record an encrypted audit timeline event
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { company_id, deal_id = null, encrypted_event, event_type_hmac, hmac, timestamp = Date.now() } = body;

    if (!company_id || !encrypted_event || !event_type_hmac || !hmac) {
      return NextResponse.json({ error: 'Missing required audit event data' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    const co = await db.prepare('SELECT id FROM crm_companies WHERE id = ? AND owner_id = ?').bind(company_id, userId).all();
    if (!co.results || co.results.length === 0) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const auditId = `crm_aud_${uuidv4().replace(/-/g, '').slice(0, 16)}`;

    await db.prepare(`
      INSERT INTO crm_audit (id, company_id, deal_id, encrypted_event, event_type_hmac, hmac, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(auditId, company_id, deal_id, encrypted_event, event_type_hmac, hmac, timestamp).run();

    return NextResponse.json({ success: true, auditId });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to record audit event' }, { status: 500 });
  }
}
