import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCrmTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// GET /api/crm/company - Fetch company setup for authenticated owner
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    const query = `
      SELECT id, owner_id, encrypted_name, currency, encrypted_custom_currencies_json, hmac, created_at, updated_at
      FROM crm_companies
      WHERE owner_id = ?
      LIMIT 1
    `;
    const rows = await db.prepare(query).bind(userId).all();
    let company = rows.results?.[0] || null;

    if (!company) {
      const companyId = `crm_co_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      await db.prepare(`
        INSERT INTO crm_companies (id, owner_id, encrypted_name, currency, encrypted_custom_currencies_json, hmac)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(companyId, userId, 'default', 'USD', null, 'auto_provisioned').run();

      const pipelineId = `crm_pl_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      const defaultStagesJson = JSON.stringify([
        { id: 'stage_1', name: 'Confidential Inquiry', color: '#6366F1', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_2', name: 'NDA Signed (Vanish)', color: '#F59E0B', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_3', name: 'Due Diligence (Vault)', color: '#3B82F6', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_4', name: 'Negotiation (Ephemeral Chat)', color: '#8B5CF6', autoBurn: true, burnMinutes: 30 },
        { id: 'stage_5', name: 'Closed Won / Burned', color: '#10B981', autoBurn: false, burnMinutes: 0 }
      ]);
      await db.prepare(`
        INSERT INTO crm_pipelines (id, company_id, encrypted_stages_json, hmac)
        VALUES (?, ?, ?, ?)
      `).bind(pipelineId, companyId, defaultStagesJson, 'auto_provisioned').run();

      const created = await db.prepare(query).bind(userId).all();
      company = created.results?.[0] || {
        id: companyId,
        owner_id: userId,
        encrypted_name: 'default',
        currency: 'USD',
        encrypted_custom_currencies_json: null,
        hmac: 'auto_provisioned',
      };
    }

    return NextResponse.json({ company });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to retrieve company configuration' }, { status: 500 });
  }
}

// POST /api/crm/company - Onboard or update company profile
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { encrypted_name, currency = 'EUR', encrypted_custom_currencies_json = null, hmac } = body;

    if (!encrypted_name || !hmac) {
      return NextResponse.json({ error: 'Missing encrypted company payload or HMAC' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    // Check if company already exists for owner
    const existing = await db.prepare('SELECT id FROM crm_companies WHERE owner_id = ? LIMIT 1').bind(userId).all();
    let companyId: string;

    if (existing.results?.length > 0) {
      companyId = existing.results[0].id;
      await db.prepare(`
        UPDATE crm_companies
        SET encrypted_name = ?, currency = ?, encrypted_custom_currencies_json = ?, hmac = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(encrypted_name, currency, encrypted_custom_currencies_json, hmac, companyId).run();
    } else {
      companyId = `crm_co_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      await db.prepare(`
        INSERT INTO crm_companies (id, owner_id, encrypted_name, currency, encrypted_custom_currencies_json, hmac)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(companyId, userId, encrypted_name, currency, encrypted_custom_currencies_json, hmac).run();

      // Seed default encrypted pipeline stages for new company
      const pipelineId = `crm_pl_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      const defaultStagesJson = JSON.stringify([
        { id: 'stage_1', name: 'Confidential Inquiry', color: '#6366F1', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_2', name: 'NDA Signed (Vanish)', color: '#F59E0B', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_3', name: 'Due Diligence (Vault)', color: '#3B82F6', autoBurn: false, burnMinutes: 0 },
        { id: 'stage_4', name: 'Negotiation (Ephemeral Chat)', color: '#8B5CF6', autoBurn: true, burnMinutes: 30 },
        { id: 'stage_5', name: 'Closed Won / Burned', color: '#10B981', autoBurn: false, burnMinutes: 0 }
      ]);
      await db.prepare(`
        INSERT INTO crm_pipelines (id, company_id, encrypted_stages_json, hmac)
        VALUES (?, ?, ?, ?)
      `).bind(pipelineId, companyId, defaultStagesJson, hmac).run();
    }

    return NextResponse.json({ success: true, companyId });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to save company configuration' }, { status: 500 });
  }
}
