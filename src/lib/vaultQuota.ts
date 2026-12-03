/**
 * src/lib/vaultQuota.ts
 * Unified Combined Stealth Vault Storage Metering & Quota Enforcement across all 16 products.
 * Customers share ONE combined Stealth Vault storage pool across their workspace;
 * when storage runs low/full, every product enforces the limit cleanly and directs users to upgrade.
 */

import { getB2Diagnostics } from './storageAdapter';
import { getSubscriptionStatus } from './subscription';
import {
  ALL_16_STEALTH_PRODUCTS,
  type StealthProductKey,
  type StealthTierId,
  type StealthTierSpec,
  type ScaledTierLimits,
  STEALTH_TIER_SPECS,
  STEALTH_TIER_RANK,
  normalizeStealthPlan,
  isDowngradePlan,
  clampPlanSeats,
  computeScaledTierLimits,
} from './plans';

export {
  ALL_16_STEALTH_PRODUCTS,
  type StealthProductKey,
  type StealthTierId,
  type StealthTierSpec,
  type ScaledTierLimits,
  STEALTH_TIER_SPECS,
  STEALTH_TIER_RANK,
  normalizeStealthPlan,
  isDowngradePlan,
  clampPlanSeats,
  computeScaledTierLimits,
};

export interface ProductStorageUsage {
  product: StealthProductKey;
  label: string;
  usedBytes: number;
  itemCount: number;
  storageTier: string;
}

export type AccountGovernanceStatus = 'ACTIVE' | 'CANCELLED' | 'BANNED' | 'CARD_DECLINED' | 'ERROR';

export interface UnifiedVaultStorageSummary {
  userId: string;
  plan: StealthTierId;
  tierName: string;
  seats: number;
  accountStatus: AccountGovernanceStatus;
  billingCycle: 'yearly' | 'monthly';
  payingAmountUsd: number;
  nextPaymentDate: string | null;
  maxUsersPerWorkspace: number;
  maxTotalUsers: number;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  lockedProducts: StealthProductKey[];
  seedEpoch: number;
  quotaBytes: number;
  quotaGb: number;
  usedBytes: number;
  remainingBytes: number;
  usagePercent: number;
  warningLevel: 'ok' | 'low' | 'critical' | 'exceeded';
  upgradeUrl: string;
  products: ProductStorageUsage[];
  backends: ReturnType<typeof getB2Diagnostics>;
}

const PLAN_QUOTA_GB: Record<string, number> = {
  FREE: 2,
  FREE_TRIAL: 2,
  STARTER: 100,
  CONTRACTOR: 100,
  PRO: 500,
  PHANTOM: 500,
  ELITE: 3072,
  ENTERPRISE: 3072,
};

const PRODUCT_LABELS: Record<StealthProductKey, string> = {
  vault: 'Stealth Vault',
  vanish: 'Stealth Vanish',
  relay: 'Stealth Relay',
  pass: 'Stealth Pass',
  writer: 'Stealth Writer',
  sheet: 'Stealth Sheet',
  notes: 'Stealth Notes',
  canvas: 'Stealth Canvas',
  tasks: 'Stealth Tasks',
  calendar: 'Stealth Calendar',
  contacts: 'Stealth Contacts',
  bookings: 'Stealth Bookings',
  meeting: 'Stealth Meeting',
  chat: 'Stealth Chat',
  crm: 'Stealth CRM',
  sign: 'Stealth Sign',
};

const PRODUCT_TIER: Record<StealthProductKey, string> = {
  vault: 'R2 (<50MB) + Backblaze B2 (>=50MB)',
  vanish: 'R2 / B2 Combined Vault',
  relay: 'R2 Encrypted Aliases & Rules',
  pass: 'R2 Combined Vault Shards',
  writer: 'R2 Combined Vault Docs',
  sheet: 'R2 Combined Vault Sheets',
  notes: 'R2 Combined Vault Notes',
  canvas: 'R2 Combined Vault Boards',
  tasks: 'R2 Combined Vault Checklists',
  calendar: 'R2 Combined Vault Events',
  contacts: 'R2 Combined Vault Directory',
  bookings: 'R2 Combined Vault Schedules',
  meeting: 'B2 Archival + R2 Meta',
  chat: 'Zero-Disk RAM (PQC Ephemeral) + Vault Exports',
  crm: 'R2 Combined Vault Pipeline',
  sign: 'R2 Combined Vault Envelopes',
};

export async function ensureVaultStorageTables(db: any) {
  try {
    await db.exec?.(`
      CREATE TABLE IF NOT EXISTS vault_storage_ledger (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product TEXT NOT NULL,
        storage_key TEXT NOT NULL,
        storage_backend TEXT DEFAULT 'r2',
        size_bytes INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_vault_ledger_user_prod ON vault_storage_ledger(user_id, product);
      CREATE INDEX IF NOT EXISTS idx_vault_ledger_key ON vault_storage_ledger(storage_key);
    `);
    try { await db.exec?.(`ALTER TABLE vault_files ADD COLUMN storage_backend TEXT DEFAULT 'r2';`); } catch {}
    try { await db.exec?.(`ALTER TABLE vault_file_chunks ADD COLUMN storage_backend TEXT DEFAULT 'r2';`); } catch {}
    try { await db.exec?.(`ALTER TABLE stealth_secrets ADD COLUMN user_id TEXT;`); } catch {}
    try { await db.exec?.(`ALTER TABLE stealth_secrets ADD COLUMN size_bytes INTEGER DEFAULT 0;`); } catch {}
    try { await db.exec?.(`ALTER TABLE user_subscriptions ADD COLUMN billing_cycle TEXT DEFAULT 'yearly';`); } catch {}
    try { await db.exec?.(`ALTER TABLE user_subscriptions ADD COLUMN amount_usd REAL DEFAULT 15;`); } catch {}
    try { await db.exec?.(`ALTER TABLE user_subscriptions ADD COLUMN seats INTEGER DEFAULT 1;`); } catch {}
    try { await db.exec?.(`ALTER TABLE user_subscriptions ADD COLUMN seed_epoch INTEGER DEFAULT 1;`); } catch {}
    try { await db.exec?.(`ALTER TABLE user_subscriptions ADD COLUMN last_seed_reset_at DATETIME;`); } catch {}
  } catch {}
}

export async function recordVaultStorageObject(params: {
  db: any;
  id: string;
  userId: string;
  product: StealthProductKey;
  storageKey: string;
  storageBackend?: string;
  sizeBytes: number;
}) {
  const { db, id, userId, product, storageKey, storageBackend = 'r2', sizeBytes } = params;
  await ensureVaultStorageTables(db);
  await db
    .prepare(
      `INSERT INTO vault_storage_ledger (id, user_id, product, storage_key, storage_backend, size_bytes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         product = excluded.product,
         storage_key = excluded.storage_key,
         storage_backend = excluded.storage_backend,
         size_bytes = excluded.size_bytes,
         updated_at = CURRENT_TIMESTAMP`
    )
    .bind(id, userId, product, storageKey, storageBackend, Math.max(0, Math.round(sizeBytes)))
    .run();
}

export async function deleteVaultStorageObject(db: any, idOrKey: string, userId?: string) {
  await ensureVaultStorageTables(db);
  if (userId) {
    await db
      .prepare(`DELETE FROM vault_storage_ledger WHERE (id = ? OR storage_key = ?) AND user_id = ?`)
      .bind(idOrKey, idOrKey, userId)
      .run();
  } else {
    await db
      .prepare(`DELETE FROM vault_storage_ledger WHERE id = ? OR storage_key = ?`)
      .bind(idOrKey, idOrKey)
      .run();
  }
}

async function resolveUserQuotaBytes(db: any, userId: string): Promise<{
  plan: StealthTierId;
  tierName: string;
  seats: number;
  accountStatus: AccountGovernanceStatus;
  billingCycle: 'yearly' | 'monthly';
  payingAmountUsd: number;
  nextPaymentDate: string | null;
  maxUsersPerWorkspace: number;
  maxTotalUsers: number;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  lockedProducts: StealthProductKey[];
  seedEpoch: number;
  quotaGb: number;
  quotaBytes: number;
}> {
  let rawPlan = 'FREE';
  let accountStatus: AccountGovernanceStatus = 'ACTIVE';
  let billingCycle: 'yearly' | 'monthly' = 'yearly';
  let customAmountUsd: number | null = null;
  let nextPaymentDate: string | null = null;
  let rawSeats = 1;
  let seedEpoch = 1;

  try {
    const subRow: any = await db
      .prepare(
        `SELECT plan, status, current_period_end, billing_cycle, amount_usd,
                COALESCE(seats, 1) as seats, COALESCE(seed_epoch, 1) as seed_epoch
         FROM user_subscriptions WHERE LOWER(user_id) = ? LIMIT 1`
      )
      .bind(userId.trim().toLowerCase())
      .first();

    if (subRow) {
      rawPlan = String(subRow.plan || 'FREE').toUpperCase();
      const st = String(subRow.status || 'ACTIVE').toUpperCase();
      if (['ACTIVE', 'CANCELLED', 'BANNED', 'CARD_DECLINED', 'ERROR'].includes(st)) {
        accountStatus = st as AccountGovernanceStatus;
      }
      if (subRow.billing_cycle === 'monthly' || subRow.billing_cycle === 'yearly') {
        billingCycle = subRow.billing_cycle;
      }
      if (subRow.amount_usd !== null && subRow.amount_usd !== undefined) {
        customAmountUsd = Number(subRow.amount_usd);
      }
      if (subRow.seats !== null && subRow.seats !== undefined) {
        rawSeats = Math.max(1, Math.floor(Number(subRow.seats) || 1));
      }
      if (subRow.current_period_end) {
        nextPaymentDate = String(subRow.current_period_end);
      }
      seedEpoch = Math.max(1, Number(subRow.seed_epoch) || 1);
    } else {
      const sub = await getSubscriptionStatus(userId);
      if (sub?.plan) rawPlan = sub.plan.toUpperCase();
      if (sub?.current_period_end) nextPaymentDate = sub.current_period_end;
      if ((sub as any)?.seats) rawSeats = Math.max(1, Math.floor(Number((sub as any).seats) || 1));
    }
  } catch {}

  try {
    const pRow: any = await db
      .prepare(`SELECT status FROM security_personnel WHERE email = ? LIMIT 1`)
      .bind(userId.trim().toLowerCase())
      .first();
    if (pRow && String(pRow.status).toUpperCase() === 'BANNED') {
      accountStatus = 'BANNED';
    }
  } catch {}

  const scaled = computeScaledTierLimits(rawPlan, rawSeats);
  const quotaGb = scaled.storageGb;
  const defaultAmountUsd =
    scaled.plan === 'FREE'
      ? 0
      : billingCycle === 'monthly'
      ? scaled.monthlyUsd
      : scaled.yearlyMonthlyUsd;

  // Respect explicit discounted/custom billing amount recorded from Stripe or SuperAdmin while keeping >= 0
  const payingAmountUsd =
    scaled.plan === 'FREE'
      ? 0
      : customAmountUsd !== null && Number.isFinite(customAmountUsd) && customAmountUsd >= 0
      ? Number(customAmountUsd.toFixed(2))
      : defaultAmountUsd;

  return {
    plan: scaled.plan,
    tierName: scaled.tierName,
    seats: scaled.seats,
    accountStatus,
    billingCycle,
    payingAmountUsd,
    nextPaymentDate,
    maxUsersPerWorkspace: scaled.maxUsersPerWorkspace,
    maxTotalUsers: scaled.maxTotalUsers,
    workspacesPerSeat: scaled.workspacesPerSeat,
    maxWorkspaces: scaled.maxWorkspaces,
    lockedProducts: scaled.lockedProducts,
    seedEpoch,
    quotaGb,
    quotaBytes: Math.round(quotaGb * 1024 * 1024 * 1024),
  };
}

async function safeSumQuery(db: any, sql: string, ...binds: any[]): Promise<{ bytes: number; count: number }> {
  try {
    const row: any = await db.prepare(sql).bind(...binds).first();
    return {
      bytes: Number(row?.bytes || 0),
      count: Number(row?.cnt || 0),
    };
  } catch {
    return { bytes: 0, count: 0 };
  }
}

/**
 * Compute real combined Stealth Vault usage across ALL 16 products for a user.
 */
export async function getUnifiedVaultStorageSummary(
  db: any,
  userId: string
): Promise<UnifiedVaultStorageSummary> {
  await ensureVaultStorageTables(db);
  const resolved = await resolveUserQuotaBytes(db, userId);
  const { plan, quotaGb, quotaBytes } = resolved;

  // 1. Query unified ledger rows grouped by product
  const ledgerMap = new Map<string, { bytes: number; count: number }>();
  try {
    const res: any = await db
      .prepare(
        `SELECT product, COUNT(*) as cnt, COALESCE(SUM(size_bytes), 0) as bytes
         FROM vault_storage_ledger
         WHERE user_id = ?
         GROUP BY product`
      )
      .bind(userId)
      .all();
    for (const r of res?.results || []) {
      ledgerMap.set(String(r.product), {
        bytes: Number(r.bytes || 0),
        count: Number(r.cnt || 0),
      });
    }
  } catch {}

  // 2. Also measure existing SQLite-backed product tables directly so legacy items count toward the combined pool
  const [
    vaultFiles,
    vaultShares,
    vanishSecrets,
    relayAliases,
    passItems,
    notesItems,
    tasksItems,
    calendarEvents,
    contactsItems,
    bookingsItems,
    meetingRecs,
    crmDeals,
    signEnvelopes,
  ] = await Promise.all([
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(file_size), 0) as bytes FROM vault_files WHERE user_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(file_size), 0) as bytes FROM vault_shares WHERE owner_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(size_bytes), 0) as bytes FROM stealth_secrets WHERE user_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(COALESCE(alias_address,'')) + LENGTH(COALESCE(forward_to,'')) + 256), 0) as bytes FROM relay_aliases WHERE user_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_pass_items WHERE user_id = ? AND is_trashed = 0`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_notes_items WHERE user_id = ? AND is_trashed = 0 AND id NOT IN (SELECT it.note_id FROM stealth_notes_item_tags it JOIN stealth_notes_tags t ON it.tag_id = t.id WHERE t.name = 'Task')`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_notes_items WHERE user_id = ? AND is_trashed = 0 AND id IN (SELECT it.note_id FROM stealth_notes_item_tags it JOIN stealth_notes_tags t ON it.tag_id = t.id WHERE t.name = 'Task')`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_calendar_events WHERE user_id = ? AND is_trashed = 0`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_contacts WHERE user_id = ? AND is_trashed = 0`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as bytes FROM stealth_bookings_items WHERE user_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(size_bytes), 0) as bytes FROM stealth_meeting_recordings r JOIN stealth_meetings m ON r.meeting_id = m.id OR r.meeting_id = m.room_slug WHERE m.host_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(encrypted_name) + LENGTH(encrypted_amount) + LENGTH(COALESCE(encrypted_description,'')) + 256), 0) as bytes FROM crm_deals WHERE owner_id = ?`, userId),
    safeSumQuery(db, `SELECT COUNT(*) as cnt, COALESCE(SUM(LENGTH(envelope_json)), 0) as bytes FROM stealth_sign_envelopes WHERE (owner_id = ? OR owner_email = ?) AND is_trashed = 0`, userId, userId),
  ]);

  const directStats: Record<StealthProductKey, { bytes: number; count: number }> = {
    vault: {
      bytes: vaultFiles.bytes + vaultShares.bytes,
      count: vaultFiles.count + vaultShares.count,
    },
    vanish: vanishSecrets,
    relay: relayAliases,
    pass: passItems,
    writer: ledgerMap.get('writer') || { bytes: 0, count: 0 },
    sheet: ledgerMap.get('sheet') || { bytes: 0, count: 0 },
    notes: notesItems,
    canvas: ledgerMap.get('canvas') || { bytes: 0, count: 0 },
    tasks: tasksItems,
    calendar: calendarEvents,
    contacts: contactsItems,
    bookings: {
      bytes: Math.max(bookingsItems.bytes, ledgerMap.get('bookings')?.bytes || 0),
      count: Math.max(bookingsItems.count, ledgerMap.get('bookings')?.count || 0),
    },
    meeting: {
      bytes: Math.max(meetingRecs.bytes, ledgerMap.get('meeting')?.bytes || 0),
      count: Math.max(meetingRecs.count, ledgerMap.get('meeting')?.count || 0),
    },
    chat: ledgerMap.get('chat') || { bytes: 0, count: 0 },
    crm: crmDeals,
    sign: {
      bytes: Math.max(signEnvelopes.bytes, ledgerMap.get('sign')?.bytes || 0),
      count: Math.max(signEnvelopes.count, ledgerMap.get('sign')?.count || 0),
    },
  };

  // Merge non-overlapping ledger entries (for products that store blobs in Stealth Vault alongside metadata tables)
  const products: ProductStorageUsage[] = ALL_16_STEALTH_PRODUCTS.map((product) => {
    const direct = directStats[product];
    const ledger = ledgerMap.get(product);
    const usedBytes =
      product === 'vault' || product === 'writer' || product === 'sheet' || product === 'canvas' || product === 'chat'
        ? Math.max(direct.bytes, ledger?.bytes || 0)
        : Math.max(direct.bytes, ledger?.bytes || 0);
    const itemCount = Math.max(direct.count, ledger?.count || 0);
    return {
      product,
      label: PRODUCT_LABELS[product],
      usedBytes,
      itemCount,
      storageTier: PRODUCT_TIER[product],
    };
  });

  const usedBytes = products.reduce((sum, p) => sum + p.usedBytes, 0);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const usagePercent = quotaBytes > 0 ? Math.min(100, Number(((usedBytes / quotaBytes) * 100).toFixed(2))) : 0;

  let warningLevel: UnifiedVaultStorageSummary['warningLevel'] = 'ok';
  if (usedBytes >= quotaBytes) warningLevel = 'exceeded';
  else if (usagePercent >= 90) warningLevel = 'critical';
  else if (usagePercent >= 80) warningLevel = 'low';

  return {
    userId,
    plan,
    tierName: resolved.tierName,
    seats: resolved.seats,
    accountStatus: resolved.accountStatus,
    billingCycle: resolved.billingCycle,
    payingAmountUsd: resolved.payingAmountUsd,
    nextPaymentDate: resolved.nextPaymentDate,
    maxUsersPerWorkspace: resolved.maxUsersPerWorkspace,
    maxTotalUsers: resolved.maxTotalUsers,
    workspacesPerSeat: resolved.workspacesPerSeat,
    maxWorkspaces: resolved.maxWorkspaces,
    lockedProducts: resolved.lockedProducts,
    seedEpoch: resolved.seedEpoch,
    quotaBytes,
    quotaGb,
    usedBytes,
    remainingBytes,
    usagePercent,
    warningLevel,
    upgradeUrl: '/pricing',
    products,
    backends: getB2Diagnostics(),
  };
}

/**
 * Enforce unified combined Stealth Vault quota and admin RBAC account status before persisting any new object or record.
 */
export async function assertStorageQuota(
  db: any,
  userId: string,
  incomingBytes: number
): Promise<
  | { allowed: true; summary: UnifiedVaultStorageSummary }
  | {
      allowed: false;
      status: 413;
      summary: UnifiedVaultStorageSummary;
      body: {
        error: 'STORAGE_QUOTA_EXCEEDED';
        accountStatus?: AccountGovernanceStatus;
        message: string;
        usedBytes: number;
        quotaBytes: number;
        remainingBytes: number;
        incomingBytes: number;
        upgradeUrl: string;
      };
    }
> {
  const summary = await getUnifiedVaultStorageSummary(db, userId);
  if (
    summary.accountStatus === 'BANNED' ||
    summary.accountStatus === 'CARD_DECLINED' ||
    summary.accountStatus === 'ERROR'
  ) {
    return {
      allowed: false,
      status: 413,
      summary,
      body: {
        error: 'STORAGE_QUOTA_EXCEEDED',
        accountStatus: summary.accountStatus,
        message:
          summary.accountStatus === 'BANNED'
            ? 'Account access is suspended by Administrative Governance (BANNED).'
            : summary.accountStatus === 'CARD_DECLINED'
            ? 'Your last subscription payment was declined (CARD_DECLINED). Update your billing method to resume encrypted writes.'
            : 'Your workspace subscription encountered a billing or governance error (ERROR). Contact support or upgrade plan.',
        usedBytes: summary.usedBytes,
        quotaBytes: summary.quotaBytes,
        remainingBytes: summary.remainingBytes,
        incomingBytes,
        upgradeUrl: '/pricing',
      },
    };
  }
  if (incomingBytes > 0 && summary.usedBytes + incomingBytes > summary.quotaBytes) {
    return {
      allowed: false,
      status: 413,
      summary,
      body: {
        error: 'STORAGE_QUOTA_EXCEEDED',
        message: `Combined Stealth Vault storage limit reached (${summary.quotaGb} GB on ${summary.tierName} plan). Upgrade your storage plan to continue saving encrypted files and workspace data.`,
        usedBytes: summary.usedBytes,
        quotaBytes: summary.quotaBytes,
        remainingBytes: summary.remainingBytes,
        incomingBytes,
        upgradeUrl: '/pricing',
      },
    };
  }
  return { allowed: true, summary };
}

/**
 * Provision up to targetWorkspaceCount owned workspaces for an account on upgrade/checkout,
 * and rebalance combined Vault storage pools cleanly (50% minimum on primary, >=10 GB on additional).
 */
export async function provisionPurchasedWorkspaces(
  db: any,
  email: string,
  targetTier: StealthTierId,
  requestedSeatsOrCount: number,
  seatsOverride?: number
) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return;
  const seats = clampPlanSeats(targetTier, seatsOverride ?? requestedSeatsOrCount);
  const scaled = computeScaledTierLimits(targetTier, seats);
  const cappedCount = Math.max(1, Math.min(scaled.maxWorkspaces, Math.floor(requestedSeatsOrCount || 1)));

  try {
    try {
      await db.prepare(`ALTER TABLE workspaces ADD COLUMN admin_email TEXT DEFAULT ''`).run();
    } catch {}

    const ownedRes: any = await db
      .prepare(`
        SELECT id, COALESCE(storage_allocation_gb, 0) as storage_allocation_gb
        FROM workspaces
        WHERE LOWER(owner_id) = ?
        ORDER BY created_at ASC
      `)
      .bind(cleanEmail)
      .all();

    let wsList = (ownedRes?.results || []) as any[];
    if (wsList.length === 0) {
      const wsId = `ws_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const prefix = cleanEmail.split('@')[0] || 'User';
      const slug = `${prefix.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;
      await db
        .prepare(`INSERT INTO workspaces (id, name, slug, owner_id, admin_email, storage_allocation_gb) VALUES (?, ?, ?, ?, ?, ?)`)
        .bind(wsId, `${prefix}'s Workspace`, slug, cleanEmail, cleanEmail, scaled.storageGb)
        .run();
      await db
        .prepare(`INSERT INTO workspace_members (id, workspace_id, user_id, role) VALUES (?, ?, ?, 'owner')`)
        .bind(`wm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, wsId, cleanEmail)
        .run();
      wsList = [{ id: wsId, storage_allocation_gb: scaled.storageGb }];
    }

    // Rebalance storage pools within scaled tier quota
    if (wsList.length === 1) {
      await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(scaled.storageGb, wsList[0].id).run();
    } else if (targetTier === 'FREE') {
      await db.prepare(`UPDATE workspaces SET storage_allocation_gb = 2 WHERE id = ?`).bind(wsList[0].id).run();
    } else {
      const minPrimary = Math.ceil(scaled.storageGb * 0.5);
      const maxDistributed = scaled.storageGb - minPrimary;
      let secondarySum = 0;
      for (let i = 1; i < wsList.length; i++) {
        const cur = Math.max(10, Number(wsList[i].storage_allocation_gb) || 10);
        const alloc = Math.min(cur, Math.max(10, maxDistributed - secondarySum));
        if (secondarySum + alloc <= maxDistributed) {
          secondarySum += alloc;
          await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(alloc, wsList[i].id).run();
        }
      }
      const primaryAlloc = Math.max(minPrimary, scaled.storageGb - secondarySum);
      await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(primaryAlloc, wsList[0].id).run();
    }
    void cappedCount;
  } catch {}
}
