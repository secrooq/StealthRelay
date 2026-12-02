/**
 * src/lib/helpdeskDb.ts
 * Database helpers, inbound email ingestion, tier classification, and resolution timeline analytics
 * for the StealthRelay Admin Helpdesk (info@stealthrelay.com).
 */

import { normalizeStealthPlan, STEALTH_TIER_SPECS, type StealthTierId } from './vaultQuota';

export type HelpdeskStatus =
  | 'UNASSIGNED'
  | 'OPEN'
  | 'PENDING'
  | 'ON_HOLD'
  | 'SOLVED'
  | 'CLOSED'
  | 'TRASH';

export type HelpdeskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export const HELPDESK_STATUSES: HelpdeskStatus[] = [
  'UNASSIGNED',
  'OPEN',
  'PENDING',
  'ON_HOLD',
  'SOLVED',
  'CLOSED',
  'TRASH',
];

export const HELPDESK_PRIORITIES: HelpdeskPriority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT',
];

export async function ensureHelpdeskTables(db: any) {
  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS helpdesk_tickets (
        id TEXT PRIMARY KEY,
        ticket_number TEXT NOT NULL UNIQUE,
        sender_email TEXT NOT NULL,
        sender_name TEXT DEFAULT '',
        recipient_email TEXT NOT NULL DEFAULT 'info@stealthrelay.com',
        subject TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'UNASSIGNED',
        priority TEXT NOT NULL DEFAULT 'MEDIUM',
        customer_tier TEXT NOT NULL DEFAULT 'FREE',
        assigned_to TEXT DEFAULT '',
        assigned_by TEXT DEFAULT '',
        last_responder_email TEXT DEFAULT '',
        last_responder_role TEXT DEFAULT '',
        source TEXT DEFAULT 'email',
        message_id TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        assigned_at DATETIME DEFAULT NULL,
        first_response_at DATETIME DEFAULT NULL,
        solved_at DATETIME DEFAULT NULL,
        closed_at DATETIME DEFAULT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run()
    .catch(() => {});

  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_helpdesk_status ON helpdesk_tickets(status)`)
    .run()
    .catch(() => {});

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS helpdesk_messages (
        id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL,
        sender_type TEXT NOT NULL DEFAULT 'CUSTOMER',
        sender_email TEXT NOT NULL,
        sender_name TEXT DEFAULT '',
        responder_role TEXT DEFAULT '',
        body TEXT NOT NULL,
        is_internal INTEGER NOT NULL DEFAULT 0,
        email_dispatched INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run()
    .catch(() => {});

  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_helpdesk_msg_ticket ON helpdesk_messages(ticket_id, created_at)`)
    .run()
    .catch(() => {});
}

export function normalizeHelpdeskStatus(val: string | undefined | null): HelpdeskStatus {
  const clean = String(val || 'UNASSIGNED').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if ((HELPDESK_STATUSES as string[]).includes(clean)) return clean as HelpdeskStatus;
  return 'UNASSIGNED';
}

export function normalizeHelpdeskPriority(val: string | undefined | null): HelpdeskPriority {
  const clean = String(val || 'MEDIUM').trim().toUpperCase();
  if ((HELPDESK_PRIORITIES as string[]).includes(clean)) return clean as HelpdeskPriority;
  return 'MEDIUM';
}

export async function lookupCustomerTier(db: any, email: string): Promise<StealthTierId> {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return 'FREE';
  try {
    const sub: any = await db
      .prepare(`
        SELECT plan FROM user_subscriptions
        WHERE LOWER(user_id) = ?
        ORDER BY COALESCE(updated_at, created_at) DESC
        LIMIT 1
      `)
      .bind(clean)
      .first();
    if (sub?.plan) {
      return normalizeStealthPlan(sub.plan);
    }
  } catch {}
  return 'FREE';
}

function diffMinutes(fromIso?: string | null, toIso?: string | null): number | null {
  if (!fromIso || !toIso) return null;
  const a = new Date(fromIso.includes('T') ? fromIso : fromIso.replace(' ', 'T') + 'Z').getTime();
  const b = new Date(toIso.includes('T') ? toIso : toIso.replace(' ', 'T') + 'Z').getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return Number(((b - a) / 60000).toFixed(1));
}

export async function ingestHelpdeskTicket(
  db: any,
  params: {
    senderEmail: string;
    senderName?: string;
    recipientEmail?: string;
    subject: string;
    body: string;
    priority?: HelpdeskPriority | string;
    source?: string;
    messageId?: string;
    customerTier?: StealthTierId | string;
  }
) {
  await ensureHelpdeskTables(db);
  const cleanEmail = String(params.senderEmail || '').trim().toLowerCase();
  const cleanSubject = String(params.subject || 'Support Inquiry').trim().slice(0, 240);
  const cleanBody = String(params.body || '').trim();
  const cleanName = String(params.senderName || cleanEmail.split('@')[0] || 'Customer').trim().slice(0, 120);
  const cleanRecipient = String(params.recipientEmail || 'info@stealthrelay.com').trim().toLowerCase();

  // Check if subject replies to an existing ticket reference like [#SR-1001] or SR-1001
  const ticketRefMatch = cleanSubject.match(/\b(SR-\d{4,})\b/i);
  if (ticketRefMatch) {
    const refNumber = ticketRefMatch[1].toUpperCase();
    const existing: any = await db
      .prepare(`SELECT id, status FROM helpdesk_tickets WHERE ticket_number = ? LIMIT 1`)
      .bind(refNumber)
      .first();
    if (existing) {
      const msgId = `hd_msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await db
        .prepare(`
          INSERT INTO helpdesk_messages (id, ticket_id, sender_type, sender_email, sender_name, body, is_internal, created_at)
          VALUES (?, ?, 'CUSTOMER', ?, ?, ?, 0, CURRENT_TIMESTAMP)
        `)
        .bind(msgId, existing.id, cleanEmail, cleanName, cleanBody)
        .run();
      // Reopen solved/pending ticket when customer replies
      const nextStatus = existing.status === 'SOLVED' || existing.status === 'PENDING' ? 'OPEN' : existing.status;
      await db
        .prepare(`UPDATE helpdesk_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .bind(nextStatus, existing.id)
        .run();
      return { ticketId: existing.id, ticketNumber: refNumber, appended: true };
    }
  }

  const countRow: any = await db
    .prepare(`SELECT COUNT(*) as cnt FROM helpdesk_tickets`)
    .first()
    .catch(() => ({ cnt: 0 }));
  const seq = 1001 + Number(countRow?.cnt || 0);
  let ticketNumber = `SR-${seq}`;

  // Ensure uniqueness if tickets were deleted
  const dupCheck: any = await db
    .prepare(`SELECT id FROM helpdesk_tickets WHERE ticket_number = ? LIMIT 1`)
    .bind(ticketNumber)
    .first()
    .catch(() => null);
  if (dupCheck) {
    ticketNumber = `SR-${seq}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  }

  const detectedTier = params.customerTier
    ? normalizeStealthPlan(params.customerTier)
    : await lookupCustomerTier(db, cleanEmail);
  const priority = normalizeHelpdeskPriority(params.priority);
  const ticketId = `hd_tkt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const msgId = `hd_msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

  await db
    .prepare(`
      INSERT INTO helpdesk_tickets (
        id, ticket_number, sender_email, sender_name, recipient_email, subject,
        status, priority, customer_tier, source, message_id, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, 'UNASSIGNED', ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `)
    .bind(
      ticketId,
      ticketNumber,
      cleanEmail,
      cleanName,
      cleanRecipient,
      cleanSubject,
      priority,
      detectedTier,
      String(params.source || 'email'),
      String(params.messageId || '')
    )
    .run();

  await db
    .prepare(`
      INSERT INTO helpdesk_messages (
        id, ticket_id, sender_type, sender_email, sender_name, body, is_internal, created_at
      )
      VALUES (?, ?, 'CUSTOMER', ?, ?, ?, 0, CURRENT_TIMESTAMP)
    `)
    .bind(msgId, ticketId, cleanEmail, cleanName, cleanBody)
    .run();

  return { ticketId, ticketNumber, appended: false, customerTier: detectedTier };
}

export async function getHelpdeskDashboardData(db: any) {
  await ensureHelpdeskTables(db);

  const [ticketsRes, messagesRes, staffRes] = await Promise.all([
    db
      .prepare(`
        SELECT * FROM helpdesk_tickets
        ORDER BY
          CASE priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
          updated_at DESC
      `)
      .all(),
    db
      .prepare(`SELECT * FROM helpdesk_messages ORDER BY created_at ASC`)
      .all(),
    db
      .prepare(`SELECT email, role, status FROM security_personnel WHERE status = 'ACTIVE' ORDER BY role ASC`)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const rawTickets = (ticketsRes?.results || []) as any[];
  const rawMessages = (messagesRes?.results || []) as any[];
  const staffList = (staffRes?.results || []) as any[];

  const msgsByTicket = new Map<string, any[]>();
  for (const m of rawMessages) {
    const tid = String(m.ticket_id);
    const arr = msgsByTicket.get(tid) || [];
    arr.push(m);
    msgsByTicket.set(tid, arr);
  }

  const tickets = rawTickets.map((t) => {
    const tMessages = msgsByTicket.get(t.id) || [];
    const tierId = normalizeStealthPlan(t.customer_tier);
    const tierSpec = STEALTH_TIER_SPECS[tierId];
    const toAssignMinutes = diffMinutes(t.created_at, t.assigned_at);
    const assignToFirstReplyMinutes = diffMinutes(t.assigned_at || t.created_at, t.first_response_at);
    const replyToSolvedMinutes = diffMinutes(t.first_response_at || t.created_at, t.solved_at);
    const totalResolutionMinutes = diffMinutes(t.created_at, t.solved_at);

    return {
      id: String(t.id),
      ticketNumber: String(t.ticket_number),
      senderEmail: String(t.sender_email),
      senderName: String(t.sender_name || ''),
      recipientEmail: String(t.recipient_email || 'info@stealthrelay.com'),
      subject: String(t.subject),
      status: normalizeHelpdeskStatus(t.status),
      priority: normalizeHelpdeskPriority(t.priority),
      customerTier: tierId,
      customerTierLabel: tierSpec.name,
      assignedTo: String(t.assigned_to || ''),
      assignedBy: String(t.assigned_by || ''),
      lastResponderEmail: String(t.last_responder_email || ''),
      lastResponderRole: String(t.last_responder_role || ''),
      source: String(t.source || 'email'),
      createdAt: String(t.created_at || ''),
      assignedAt: t.assigned_at ? String(t.assigned_at) : null,
      firstResponseAt: t.first_response_at ? String(t.first_response_at) : null,
      solvedAt: t.solved_at ? String(t.solved_at) : null,
      closedAt: t.closed_at ? String(t.closed_at) : null,
      updatedAt: String(t.updated_at || ''),
      messageCount: tMessages.length,
      messages: tMessages.map((m) => ({
        id: String(m.id),
        senderType: String(m.sender_type || 'CUSTOMER'),
        senderEmail: String(m.sender_email || ''),
        senderName: String(m.sender_name || ''),
        responderRole: String(m.responder_role || ''),
        body: String(m.body || ''),
        isInternal: Number(m.is_internal || 0) === 1,
        emailDispatched: Number(m.email_dispatched || 0) === 1,
        createdAt: String(m.created_at || ''),
      })),
      timeline: {
        toAssignMinutes,
        assignToFirstReplyMinutes,
        replyToSolvedMinutes,
        totalResolutionMinutes,
      },
    };
  });

  // Compute aggregate stats & timeline averages (excluding TRASH unless specified)
  const activePool = tickets.filter((t) => t.status !== 'TRASH');

  const statusCounts: Record<HelpdeskStatus, number> = {
    UNASSIGNED: 0,
    OPEN: 0,
    PENDING: 0,
    ON_HOLD: 0,
    SOLVED: 0,
    CLOSED: 0,
    TRASH: 0,
  };
  const priorityCounts: Record<HelpdeskPriority, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    URGENT: 0,
  };
  const tierCounts: Record<StealthTierId, number> = {
    FREE: 0,
    STARTER: 0,
    PRO: 0,
    ELITE: 0,
  };

  for (const t of tickets) {
    statusCounts[t.status] += 1;
    if (t.status !== 'TRASH') {
      priorityCounts[t.priority] += 1;
      tierCounts[t.customerTier] += 1;
    }
  }

  const avgOf = (nums: Array<number | null>): number => {
    const valid = nums.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n));
    if (valid.length === 0) return 0;
    return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1));
  };

  const avgToAssignMin = avgOf(activePool.map((t) => t.timeline.toAssignMinutes));
  const avgAssignToReplyMin = avgOf(activePool.map((t) => t.timeline.assignToFirstReplyMinutes));
  const avgReplyToSolvedMin = avgOf(activePool.map((t) => t.timeline.replyToSolvedMinutes));
  const avgTotalSolveMin = avgOf(activePool.map((t) => t.timeline.totalResolutionMinutes));

  const stageAveragesChart = [
    { stage: 'Created → Assign', avgMinutes: avgToAssignMin },
    { stage: 'Assign → Reply', avgMinutes: avgAssignToReplyMin },
    { stage: 'Reply → Solved', avgMinutes: avgReplyToSolvedMin },
    { stage: 'Total to Solve', avgMinutes: avgTotalSolveMin },
  ];

  const ticketResolutionSeries = activePool.slice(0, 10).map((t) => ({
    ticket: t.ticketNumber,
    toAssignMin: t.timeline.toAssignMinutes ?? 0,
    toReplyMin: t.timeline.assignToFirstReplyMinutes ?? 0,
    toSolveMin: t.timeline.totalResolutionMinutes ?? 0,
  }));

  const tierChart = (['FREE', 'STARTER', 'PRO', 'ELITE'] as StealthTierId[]).map((tierId) => ({
    tier: STEALTH_TIER_SPECS[tierId].name,
    tierId,
    count: tierCounts[tierId],
  }));

  const priorityChart = HELPDESK_PRIORITIES.map((p) => ({
    priority: p,
    count: priorityCounts[p],
  }));

  return {
    tickets,
    staffList,
    analytics: {
      totalActive: activePool.length,
      statusCounts,
      priorityCounts,
      tierCounts,
      avgToAssignMin,
      avgAssignToReplyMin,
      avgReplyToSolvedMin,
      avgTotalSolveMin,
      stageAveragesChart,
      ticketResolutionSeries,
      tierChart,
      priorityChart,
    },
  };
}
