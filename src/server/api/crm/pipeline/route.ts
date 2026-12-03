import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCrmTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// GET /api/crm/pipeline - Retrieve pipeline stages for company
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const companyId = req.nextUrl.searchParams.get('companyId');
    const db = getDb();
    await ensureStealthCrmTables(db);

    let query = `
      SELECT p.id, p.company_id, p.encrypted_stages_json, p.hmac, p.updated_at
      FROM crm_pipelines p
      JOIN crm_companies c ON c.id = p.company_id
      WHERE c.owner_id = ?
    `;
    const params: any[] = [userId];

    if (companyId) {
      query += ` AND p.company_id = ?`;
      params.push(companyId);
    }
    query += ` ORDER BY p.created_at DESC LIMIT 1`;

    const rows = await db.prepare(query).bind(...params).all();
    const pipeline = rows.results?.[0] || null;

    return NextResponse.json({ pipeline });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to retrieve pipeline stages' }, { status: 500 });
  }
}

// PUT /api/crm/pipeline - Update custom pipeline stages
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { company_id, encrypted_stages_json, hmac } = body;

    if (!company_id || !encrypted_stages_json || !hmac) {
      return NextResponse.json({ error: 'Missing required pipeline payload or HMAC' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    // Verify company ownership
    const co = await db.prepare('SELECT id FROM crm_companies WHERE id = ? AND owner_id = ?').bind(company_id, userId).all();
    if (!co.results || co.results.length === 0) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existing = await db.prepare('SELECT id FROM crm_pipelines WHERE company_id = ? LIMIT 1').bind(company_id).all();

    if (existing.results?.length > 0) {
      await db.prepare(`
        UPDATE crm_pipelines
        SET encrypted_stages_json = ?, hmac = ?, updated_at = CURRENT_TIMESTAMP
        WHERE company_id = ?
      `).bind(encrypted_stages_json, hmac, company_id).run();
    } else {
      const pipelineId = `crm_pl_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      await db.prepare(`
        INSERT INTO crm_pipelines (id, company_id, encrypted_stages_json, hmac)
        VALUES (?, ?, ?, ?)
      `).bind(pipelineId, company_id, encrypted_stages_json, hmac).run();
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to update pipeline stages' }, { status: 500 });
  }
}
