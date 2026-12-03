import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertCrmStorageQuota } from '@/lib/vaultQuota';
import { getDb, ensureStealthCrmTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


async function ensureDefaultCrmCompany(db: any, userId: string): Promise<string> {
  const existing = await db.prepare('SELECT id FROM crm_companies WHERE owner_id = ? LIMIT 1').bind(userId).all();
  if (existing.results?.length > 0) {
    return existing.results[0].id;
  }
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

  return companyId;
}

// GET /api/crm/deal - List deals with optional HMAC blind search & stage filtering
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const companyId = searchParams.get('companyId');
    const stage = searchParams.get('stage');
    const category = searchParams.get('category');
    const tag = searchParams.get('tag');
    const searchHmac = searchParams.get('searchHmac');

    const db = getDb();
    await ensureStealthCrmTables(db);

    let query = `
      SELECT d.id, d.company_id, d.owner_id, d.owner_name, d.encrypted_name, d.encrypted_company_name,
             d.encrypted_amount, d.currency, d.stage, d.company_hmac, d.contact_id,
             d.start_date, d.closing_date,
             d.encrypted_description, d.encrypted_product, d.category, d.tags, d.hmac,
             d.created_at, d.updated_at
      FROM crm_deals d
      JOIN crm_companies c ON c.id = d.company_id
      WHERE c.owner_id = ?
    `;
    const params: any[] = [userId];

    if (companyId) {
      query += ` AND d.company_id = ?`;
      params.push(companyId);
    }
    if (stage) {
      query += ` AND d.stage = ?`;
      params.push(stage);
    }
    if (category) {
      query += ` AND d.category = ?`;
      params.push(category);
    }
    if (tag) {
      query += ` AND d.tags LIKE ?`;
      params.push(`%${tag}%`);
    }
    if (searchHmac) {
      query += ` AND (d.hmac = ? OR d.company_hmac = ?)`;
      params.push(searchHmac, searchHmac);
    }

    query += ` ORDER BY d.created_at DESC`;

    const rows = await db.prepare(query).bind(...params).all();
    const deals = rows.results || [];

    // Also fetch derived counts for linked contacts if any contacts exist
    const contactIds = deals.map((d: any) => d.contact_id).filter(Boolean);
    const derivedStats: Record<string, { roomsCount: number; docsCount: number }> = {};

    for (const cid of contactIds) {
      try {
        let roomsCount = 0;
        let docsCount = 0;
        try {
          const roomsRes = await db.prepare(
            `SELECT COUNT(*) as count FROM stealth_chat_auth WHERE user_id = ? OR guest_id = ?`
          ).bind(cid, cid).all();
          roomsCount = Number(roomsRes.results?.[0]?.count || 0);
        } catch {}

        try {
          const docsRes = await db.prepare(
            `SELECT COUNT(*) as count FROM vault_items WHERE user_id = ?`
          ).bind(cid).all();
          docsCount = Number(docsRes.results?.[0]?.count || 0);
        } catch {}

        derivedStats[cid] = { roomsCount, docsCount };
      } catch {
        derivedStats[cid] = { roomsCount: 0, docsCount: 0 };
      }
    }

    return NextResponse.json({ deals, derivedStats });
  } catch (err: any) {
    console.error('Failed to retrieve deals:', err);
    return NextResponse.json({ error: 'Failed to retrieve deals', details: err?.message }, { status: 500 });
  }
}

// POST /api/crm/deal - Create an encrypted deal
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      company_id,
      owner_name = 'Workspace Owner',
      encrypted_name,
      encrypted_company_name,
      encrypted_amount,
      currency = 'USD',
      stage,
      company_hmac,
      contact_id = null,
      start_date = null,
      closing_date = null,
      encrypted_description = null,
      encrypted_product = null,
      category = null,
      tags = null,
      hmac
    } = body;

    if (!encrypted_name || !encrypted_amount || !stage || !hmac) {
      return NextResponse.json({ error: 'Missing required deal parameters or HMAC' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);
    const crmPayloadBytes = Buffer.byteLength(JSON.stringify(body), 'utf8');
    const quotaCheck = await assertCrmStorageQuota(db, userId, crmPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }

    let effectiveCompanyId = '';
    if (company_id) {
      const co = await db.prepare('SELECT id FROM crm_companies WHERE id = ? AND owner_id = ?').bind(company_id, userId).all();
      if (co.results && co.results.length > 0) {
        effectiveCompanyId = co.results[0].id;
      }
    }
    if (!effectiveCompanyId) {
      effectiveCompanyId = await ensureDefaultCrmCompany(db, userId);
    }

    const dealId = `crm_dl_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
    const nowIso = new Date().toISOString();

    await db.prepare(`
      INSERT INTO crm_deals (
        id, company_id, owner_id, owner_name, encrypted_name, encrypted_company_name,
        encrypted_amount, currency, stage, company_hmac, contact_id, start_date, closing_date,
        encrypted_description, encrypted_product, category, tags, hmac
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      dealId,
      effectiveCompanyId,
      userId,
      owner_name || 'Workspace Owner',
      encrypted_name,
      encrypted_company_name || encrypted_name,
      encrypted_amount,
      currency || 'USD',
      stage,
      company_hmac || hmac,
      contact_id,
      start_date,
      closing_date,
      encrypted_description,
      encrypted_product,
      category,
      tags,
      hmac
    ).run();

    // Link contact if specified
    if (contact_id) {
      const linkId = `crm_lnk_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      await db.prepare(`
        INSERT OR IGNORE INTO crm_contacts_link (id, company_id, contact_id, verified_badge)
        VALUES (?, ?, ?, 'ML-DSA-65')
      `).bind(linkId, effectiveCompanyId, contact_id).run();
    }

    return NextResponse.json({ success: true, dealId, companyId: effectiveCompanyId, createdAt: nowIso });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to create deal' }, { status: 500 });
  }
}

// PUT /api/crm/deal - Update stage or deal properties
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      owner_name,
      stage,
      encrypted_name,
      encrypted_company_name,
      encrypted_amount,
      currency,
      contact_id,
      start_date,
      closing_date,
      encrypted_description,
      encrypted_product,
      category,
      tags,
      hmac
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing deal id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    // Verify ownership
    const deal = await db.prepare(`
      SELECT d.id FROM crm_deals d
      JOIN crm_companies c ON c.id = d.company_id
      WHERE d.id = ? AND c.owner_id = ?
    `).bind(id, userId).all();

    if (!deal.results || deal.results.length === 0) {
      return NextResponse.json({ error: 'Forbidden or deal not found' }, { status: 404 });
    }

    // Build update dynamically
    let updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    let params: any[] = [];

    if (owner_name !== undefined) {
      updates.push('owner_name = ?');
      params.push(owner_name);
    }

    if (stage !== undefined) {
      updates.push('stage = ?');
      params.push(stage);
    }
    if (encrypted_name !== undefined) {
      updates.push('encrypted_name = ?');
      params.push(encrypted_name);
    }
    if (encrypted_company_name !== undefined) {
      updates.push('encrypted_company_name = ?');
      params.push(encrypted_company_name);
    }
    if (encrypted_amount !== undefined) {
      updates.push('encrypted_amount = ?');
      params.push(encrypted_amount);
    }
    if (currency !== undefined) {
      updates.push('currency = ?');
      params.push(currency);
    }
    if (contact_id !== undefined) {
      updates.push('contact_id = ?');
      params.push(contact_id || null);
    }
    if (start_date !== undefined) {
      updates.push('start_date = ?');
      params.push(start_date || null);
    }
    if (closing_date !== undefined) {
      updates.push('closing_date = ?');
      params.push(closing_date || null);
    }
    if (encrypted_description !== undefined) {
      updates.push('encrypted_description = ?');
      params.push(encrypted_description);
    }
    if (encrypted_product !== undefined) {
      updates.push('encrypted_product = ?');
      params.push(encrypted_product);
    }
    if (category !== undefined) {
      updates.push('category = ?');
      params.push(category);
    }
    if (tags !== undefined) {
      updates.push('tags = ?');
      params.push(tags);
    }
    if (hmac !== undefined) {
      updates.push('hmac = ?');
      params.push(hmac);
    }

    params.push(id);
    await db.prepare(`UPDATE crm_deals SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to update deal' }, { status: 500 });
  }
}

// DELETE /api/crm/deal - Burn or delete deal
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing deal id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCrmTables(db);

    const deal = await db.prepare(`
      SELECT d.id FROM crm_deals d
      JOIN crm_companies c ON c.id = d.company_id
      WHERE d.id = ? AND c.owner_id = ?
    `).bind(id, userId).all();

    if (!deal.results || deal.results.length === 0) {
      return NextResponse.json({ error: 'Forbidden or not found' }, { status: 404 });
    }

    await db.prepare('DELETE FROM crm_deals WHERE id = ?').bind(id).run();
    try { await db.prepare('DELETE FROM crm_audit WHERE deal_id = ?').bind(id).run(); } catch {}

    return NextResponse.json({ success: true, burned: true });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to burn deal' }, { status: 500 });
  }
}
