import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
import { getUnifiedVaultStorageSummary } from '@/lib/vaultQuota';


async function resolveUser(req: NextRequest) {
  const session = await auth();
  return session?.user?.email?.trim().toLowerCase();
}

async function ensureWorkspacesSchema(db: any) {
  try {
    await db.prepare('ALTER TABLE workspaces ADD COLUMN storage_allocation_gb INTEGER DEFAULT 100').run();
  } catch {}
  try {
    await db.prepare("ALTER TABLE workspaces ADD COLUMN admin_email TEXT DEFAULT ''").run();
  } catch {}
  try {
    await db.prepare('ALTER TABLE workspaces ADD COLUMN block_sso INTEGER DEFAULT 0').run();
  } catch {}
}

const MIN_DISTRIBUTED_WS_GB = 10;

const WORKSPACE_SCOPED_TABLES = [
  'stealth_bookings_items',
  'stealth_contacts',
  'stealth_calendar_events',
  'stealth_calendar_calendars',
  'stealth_calendar_booking_pages',
  'stealth_notes_items',
  'stealth_notes_notebooks',
  'stealth_notes_tags',
  'stealth_notes_audit',
  'stealth_pass_items',
  'stealth_pass_folders',
  'stealth_pass_audit',
  'stealth_pass_tags',
  'stealth_pass_categories',
  'stealth_tasks_items',
  'stealth_meetings',
  'crm_companies',
  'crm_pipelines',
  'crm_deals',
  'vault_files',
  'vault_folders',
  'stealth_chat_messages',
  'stealth_sign_envelopes',
];

const USER_SCOPED_TABLES = [
  'aliases',
  'secrets',
  'vault_files',
  'vault_folders',
  'vault_storage_ledger',
  'stealth_bookings_items',
  'stealth_contacts',
  'stealth_calendar_events',
  'stealth_notes_items',
  'stealth_pass_items',
  'stealth_tasks_items',
  'stealth_meetings',
  'stealth_chat_messages',
  'stealth_sign_envelopes',
];

async function wipeWorkspaceScopedData(db: any, workspaceId: string, wipeUserTablesForEmail?: string) {
  for (const table of WORKSPACE_SCOPED_TABLES) {
    try {
      await db.prepare(`DELETE FROM ${table} WHERE workspace_id = ?`).bind(workspaceId).run();
    } catch {}
  }
  if (wipeUserTablesForEmail) {
    for (const table of USER_SCOPED_TABLES) {
      try {
        await db.prepare(`DELETE FROM ${table} WHERE LOWER(user_id) = ?`).bind(wipeUserTablesForEmail).run();
      } catch {}
    }
  }
}

function computePrimaryMinimumGb(tierQuotaGb: number): number {
  return tierQuotaGb <= 2 ? tierQuotaGb : Math.ceil(tierQuotaGb * 0.5);
}

// GET /api/workspaces -> List all workspaces the user belongs to + current active workspace + storage allocation
export async function GET(req: NextRequest) {
  try {
    const userEmail = await resolveUser(req);
    if (!userEmail) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureWorkspacesSchema(db);
    const quotaSummary = await getUnifiedVaultStorageSummary(db, userEmail);
    const tierQuotaGb = quotaSummary.quotaGb ?? 2;

    // 1. Ensure personal default workspace exists for the user
    const existingMembership: any = await db.prepare(`
      SELECT w.id, w.name, w.slug, w.owner_id, COALESCE(NULLIF(w.admin_email, ''), w.owner_id) as admin_email, COALESCE(w.storage_allocation_gb, ?) as storage_allocation_gb, COALESCE(w.block_sso, 0) as block_sso, wm.role
      FROM workspaces w
      JOIN workspace_members wm ON w.id = wm.workspace_id
      WHERE LOWER(wm.user_id) = ?
      ORDER BY w.created_at ASC
    `).bind(tierQuotaGb, userEmail).all();

    let userWorkspaces = existingMembership.results || [];

    if (userWorkspaces.length === 0) {
      const defaultName = `${userEmail.split('@')[0]}'s Workspace`;
      const defaultSlug = `${userEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '-')}-ws-${Math.random().toString(36).substring(2, 6)}`;
      const wsId = 'ws_' + uuidv4().replace(/-/g, '').substring(0, 16);

      await db.prepare(`
        INSERT INTO workspaces (id, name, slug, owner_id, admin_email, storage_allocation_gb)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(wsId, defaultName, defaultSlug, userEmail, userEmail, tierQuotaGb).run();

      await db.prepare(`
        INSERT INTO workspace_members (id, workspace_id, user_id, role)
        VALUES (?, ?, ?, 'owner')
      `).bind('wm_' + uuidv4().replace(/-/g, '').substring(0, 16), wsId, userEmail).run();

      userWorkspaces = [{
        id: wsId,
        name: defaultName,
        slug: defaultSlug,
        owner_id: userEmail,
        admin_email: userEmail,
        storage_allocation_gb: tierQuotaGb,
        role: 'owner'
      }];
    } else {
      // Reconcile owned workspace allocations strictly with the user's actual subscription plan quota
      const ownedWorkspaces = userWorkspaces.filter(
        (w: any) => String(w.owner_id || '').trim().toLowerCase() === userEmail
      );
      if (ownedWorkspaces.length === 1 && Number(ownedWorkspaces[0].storage_allocation_gb) !== tierQuotaGb) {
        ownedWorkspaces[0].storage_allocation_gb = tierQuotaGb;
        try {
          await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(tierQuotaGb, ownedWorkspaces[0].id).run();
        } catch {}
      } else if (ownedWorkspaces.length > 1) {
        const ownedSum = ownedWorkspaces.reduce((acc: number, w: any) => acc + (Number(w.storage_allocation_gb) || 0), 0);
        if (ownedSum !== tierQuotaGb) {
          if (tierQuotaGb <= 2) {
            ownedWorkspaces[0].storage_allocation_gb = 2;
            try {
              await db.prepare(`UPDATE workspaces SET storage_allocation_gb = 2 WHERE id = ?`).bind(ownedWorkspaces[0].id).run();
            } catch {}
          } else {
            const minPrimary = computePrimaryMinimumGb(tierQuotaGb);
            const maxDistributed = tierQuotaGb - minPrimary;
            let secSum = 0;
            for (let i = 1; i < ownedWorkspaces.length; i++) {
              const cur = Math.max(MIN_DISTRIBUTED_WS_GB, Number(ownedWorkspaces[i].storage_allocation_gb) || MIN_DISTRIBUTED_WS_GB);
              const capped = Math.min(cur, Math.max(0, maxDistributed - secSum));
              if (capped >= MIN_DISTRIBUTED_WS_GB) {
                secSum += capped;
                ownedWorkspaces[i].storage_allocation_gb = capped;
                try {
                  await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(capped, ownedWorkspaces[i].id).run();
                } catch {}
              }
            }
            const nextPrimary = Math.max(minPrimary, tierQuotaGb - secSum);
            ownedWorkspaces[0].storage_allocation_gb = nextPrimary;
            try {
              await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(nextPrimary, ownedWorkspaces[0].id).run();
            } catch {}
          }
        }
      }
    }

    // Determine current active workspace from cookie or fallback to first
    const activeWsCookie = req.cookies.get('stealth_active_workspace')?.value;
    const currentWorkspace = userWorkspaces.find((w: any) => w.id === activeWsCookie) || userWorkspaces[0];

    // Total collective storage is based on the user's tier. Calculate primary floor & remaining distributable pool
    const ownedPoolWorkspaces = userWorkspaces.filter(
      (w: any) => String(w.owner_id || '').trim().toLowerCase() === userEmail
    );
    const minPrimaryGb = computePrimaryMinimumGb(tierQuotaGb);
    const totalAllocatedGb = ownedPoolWorkspaces.reduce((acc: number, w: any) => acc + (Number(w.storage_allocation_gb) || 0), 0);
    const secondaryAllocatedGb = ownedPoolWorkspaces.slice(1).reduce((acc: number, w: any) => acc + (Number(w.storage_allocation_gb) || 0), 0);
    const maxDistributableGb = Math.max(0, tierQuotaGb - minPrimaryGb);
    const remainingDistributableGb = Math.max(0, maxDistributableGb - secondaryAllocatedGb);
    const unallocatedStorageGb = remainingDistributableGb;

    // Fetch members of current workspace
    const membersQuery: any = await db.prepare(`
      SELECT wm.id, wm.workspace_id, wm.user_id, wm.role, wm.joined_at
      FROM workspace_members wm
      WHERE wm.workspace_id = ?
      ORDER BY wm.joined_at ASC
    `).bind(currentWorkspace.id).all();

    // Fetch pending invitations of current workspace
    const invitesQuery: any = await db.prepare(`
      SELECT id, workspace_id, email, role, token, invited_by, status, expires_at, created_at
      FROM workspace_invitations
      WHERE workspace_id = ? AND status = 'pending'
      ORDER BY created_at DESC
    `).bind(currentWorkspace.id).all();

    // Enrich each workspace with its member count and real storage consumed
    let ownerBaseBytes = 0;
    try {
      const vfRow: any = await db
        .prepare(`SELECT COALESCE(SUM(file_size), 0) as b FROM vault_files WHERE user_id = ?`)
        .bind(userEmail)
        .first();
      const ledgerRow: any = await db
        .prepare(`SELECT COALESCE(SUM(size_bytes), 0) as b FROM vault_storage_ledger WHERE user_id = ?`)
        .bind(userEmail)
        .first();
      ownerBaseBytes = Math.max(Number(vfRow?.b || 0), Number(ledgerRow?.b || 0));
    } catch {}

    const enrichedWorkspaces = await Promise.all(
      userWorkspaces.map(async (ws: any, idx: number) => {
        let wsMembers: Array<{ id: string; user_id: string; role: string; joined_at: string; used_bytes: number }> = [];
        let wsInvites: Array<{ id: string; email: string; role: string; status: string; created_at: string }> = [];
        let wsScopedBytes = 0;

        try {
          const [notesB, passB, calB, ctB, bkB] = await Promise.all([
            db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_notes_items WHERE workspace_id = ? AND is_trashed = 0`).bind(ws.id).first().catch(() => ({ b: 0 })),
            db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_pass_items WHERE workspace_id = ? AND is_trashed = 0`).bind(ws.id).first().catch(() => ({ b: 0 })),
            db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_calendar_events WHERE workspace_id = ? AND is_trashed = 0`).bind(ws.id).first().catch(() => ({ b: 0 })),
            db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_contacts WHERE workspace_id = ? AND is_trashed = 0`).bind(ws.id).first().catch(() => ({ b: 0 })),
            db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_bookings_items WHERE workspace_id = ?`).bind(ws.id).first().catch(() => ({ b: 0 })),
          ]);
          wsScopedBytes =
            Number((notesB as any)?.b || 0) +
            Number((passB as any)?.b || 0) +
            Number((calB as any)?.b || 0) +
            Number((ctB as any)?.b || 0) +
            Number((bkB as any)?.b || 0);
        } catch {}

        const usedBytes = wsScopedBytes + (idx === 0 ? ownerBaseBytes : 0);

        try {
          const memRes: any = await db
            .prepare(
              `SELECT id, workspace_id, user_id, role, joined_at
               FROM workspace_members
               WHERE workspace_id = ?
               ORDER BY joined_at ASC`
            )
            .bind(ws.id)
            .all();
          const rawMembers = memRes?.results || [];
          wsMembers = await Promise.all(
            rawMembers.map(async (m: any, mIdx: number) => {
              let memberBytes = 0;
              try {
                const [mN, mP, mC, mCt, mBk] = await Promise.all([
                  db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_notes_items WHERE workspace_id = ? AND user_id = ? AND is_trashed = 0`).bind(ws.id, m.user_id).first().catch(() => ({ b: 0 })),
                  db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_pass_items WHERE workspace_id = ? AND user_id = ? AND is_trashed = 0`).bind(ws.id, m.user_id).first().catch(() => ({ b: 0 })),
                  db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_calendar_events WHERE workspace_id = ? AND user_id = ? AND is_trashed = 0`).bind(ws.id, m.user_id).first().catch(() => ({ b: 0 })),
                  db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_contacts WHERE workspace_id = ? AND user_id = ? AND is_trashed = 0`).bind(ws.id, m.user_id).first().catch(() => ({ b: 0 })),
                  db.prepare(`SELECT COALESCE(SUM(LENGTH(encrypted_data) + LENGTH(iv) + 128), 0) as b FROM stealth_bookings_items WHERE workspace_id = ? AND user_id = ?`).bind(ws.id, m.user_id).first().catch(() => ({ b: 0 })),
                ]);
                memberBytes =
                  Number((mN as any)?.b || 0) +
                  Number((mP as any)?.b || 0) +
                  Number((mC as any)?.b || 0) +
                  Number((mCt as any)?.b || 0) +
                  Number((mBk as any)?.b || 0);
              } catch {}
              if (idx === 0 && mIdx === 0) {
                memberBytes = Math.max(memberBytes, usedBytes);
              }
              return {
                id: String(m.id),
                user_id: String(m.user_id),
                role: String(m.role || 'member'),
                joined_at: String(m.joined_at || ''),
                used_bytes: memberBytes,
              };
            })
          );
        } catch {}

        if (wsMembers.length === 0) {
          wsMembers = [
            {
              id: `wm_${ws.id}_owner`,
              user_id: String(ws.owner_id || userEmail),
              role: String(ws.role || 'owner'),
              joined_at: '',
              used_bytes: usedBytes,
            },
          ];
        }

        try {
          const invRes: any = await db
            .prepare(
              `SELECT id, email, role, status, created_at
               FROM workspace_invitations
               WHERE workspace_id = ? AND status = 'pending'
               ORDER BY created_at DESC`
            )
            .bind(ws.id)
            .all();
          wsInvites = (invRes?.results || []).map((inv: any) => ({
            id: String(inv.id),
            email: String(inv.email),
            role: String(inv.role || 'member'),
            status: String(inv.status || 'pending'),
            created_at: String(inv.created_at || ''),
          }));
        } catch {}

        const wsOwnerEmail = String(ws.owner_id || userEmail).trim().toLowerCase();
        const ownerQuota = wsOwnerEmail === userEmail
          ? quotaSummary
          : await getUnifiedVaultStorageSummary(db, wsOwnerEmail).catch(() => quotaSummary);

        return {
          ...ws,
          owner_plan: ownerQuota.plan,
          owner_tier_name: ownerQuota.tierName,
          owner_seats: ownerQuota.seats,
          owner_max_users: ownerQuota.maxUsersPerWorkspace,
          owner_max_total_users: ownerQuota.maxTotalUsers,
          owner_max_workspaces: ownerQuota.maxWorkspaces,
          owner_quota_gb: ownerQuota.quotaGb,
          member_count: wsMembers.length,
          used_bytes: usedBytes,
          members: wsMembers,
          pending_invites: wsInvites,
        };
      })
    );

    const enrichedActive =
      enrichedWorkspaces.find((w: any) => w.id === currentWorkspace.id) || enrichedWorkspaces[0];
    const totalMembersCount = enrichedWorkspaces.reduce(
      (sum: number, w: any) => sum + (Number(w.member_count) || 1),
      0
    );
    const multiWorkspaceMap = new Map<string, { email: string; totalUsedBytes: number; workspaces: Array<{ id: string; name: string; role: string }> }>();
    for (const w of enrichedWorkspaces) {
      for (const m of w.members || []) {
        const em = String(m.user_id || '').trim().toLowerCase();
        if (!em) continue;
        const entry = multiWorkspaceMap.get(em) || { email: em, totalUsedBytes: 0, workspaces: [] };
        entry.totalUsedBytes += Number(m.used_bytes || 0);
        entry.workspaces.push({ id: String(w.id), name: String(w.name), role: String(m.role || 'member') });
        multiWorkspaceMap.set(em, entry);
      }
    }

    return NextResponse.json({
      workspaces: enrichedWorkspaces,
      activeWorkspace: enrichedActive,
      multiWorkspaceUsers: Array.from(multiWorkspaceMap.values()),
      ownedWorkspacesCount: ownedPoolWorkspaces.length,
      totalCapacityGb: tierQuotaGb,
      totalAllocatedGb,
      minPrimaryGb,
      maxDistributableGb,
      remainingDistributableGb,
      minSecondaryGb: MIN_DISTRIBUTED_WS_GB,
      unallocatedStorageGb,
      totalMembersCount,
      distinctUsersCount: multiWorkspaceMap.size,
      plan: quotaSummary.plan,
      tierName: quotaSummary.tierName,
      seats: quotaSummary.seats,
      workspacesPerSeat: quotaSummary.workspacesPerSeat,
      maxUsersPerWorkspace: quotaSummary.maxUsersPerWorkspace,
      maxTotalUsers: quotaSummary.maxTotalUsers,
      maxWorkspaces: quotaSummary.maxWorkspaces,
      accountStatus: quotaSummary.accountStatus,
      members: membersQuery.results || [],
      invitations: invitesQuery.results || []
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch workspaces' }, { status: 500 });
  }
}

// POST /api/workspaces -> Create a new workspace, invite member, switch, or reallocate storage
export async function POST(req: NextRequest) {
  try {
    const userEmail = await resolveUser(req);
    if (!userEmail) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { action, name, email, role = 'member', workspaceId, storageAllocationGb } = body;
    const db = getDb();
    await ensureWorkspacesSchema(db);
    const quotaSummary = await getUnifiedVaultStorageSummary(db, userEmail);
    const tierQuotaGb = quotaSummary.quotaGb ?? 2;

    if (
      (action === 'create' || action === 'invite' || action === 'reallocate' || action === 'update_settings' || (name && !action)) &&
      (quotaSummary.accountStatus === 'BANNED' || quotaSummary.accountStatus === 'CARD_DECLINED' || quotaSummary.accountStatus === 'ERROR')
    ) {
      return NextResponse.json(
        {
          error: `ACCOUNT_${quotaSummary.accountStatus}`,
          message: `Action blocked: Your account status is ${quotaSummary.accountStatus}. Please resolve billing or contact Stealth Admin.`,
        },
        { status: 403 }
      );
    }

    // Action 1: Create a brand new workspace with custom storage partition
    if (action === 'create' || (name && !action)) {
      const wsName = (name || '').trim();
      if (!wsName) {
        return NextResponse.json({ error: 'Workspace name is required.' }, { status: 400 });
      }

      // Check owned workspaces and their allocations (ordered oldest first -> wsList[0] = primary)
      const existing: any = await db.prepare(`
        SELECT w.id, w.storage_allocation_gb
        FROM workspaces w
        WHERE LOWER(w.owner_id) = ?
        ORDER BY w.created_at ASC
      `).bind(userEmail).all();

      const wsList = existing.results || [];
      const currentCount = wsList.length;

      if (currentCount >= quotaSummary.maxWorkspaces || tierQuotaGb <= 2) {
        return NextResponse.json(
          {
            error: 'WORKSPACE_LIMIT_REACHED',
            message: `Your ${quotaSummary.tierName} plan allows up to ${quotaSummary.maxWorkspaces} workspace(s) with ${tierQuotaGb} GB. Upgrade to Starter (100 GB), Pro (500 GB), or Enterprise (3 TB) to create additional workspaces.`,
          },
          { status: 403 }
        );
      }

      // Enforce strict storage split rules:
      // 1) Minimum 10 GB per secondary workspace
      // 2) Creator primary workspace must keep >= 50% of total plan quota
      const minPrimaryGb = computePrimaryMinimumGb(tierQuotaGb);
      const maxDistributableGb = Math.max(0, tierQuotaGb - minPrimaryGb);
      const existingSecondarySum = wsList.slice(1).reduce((acc: number, w: any) => acc + (Number(w.storage_allocation_gb) || 0), 0);
      const remainingDistributableGb = Math.max(0, maxDistributableGb - existingSecondarySum);

      let newWsAllocation = Number(storageAllocationGb);
      if (isNaN(newWsAllocation) || newWsAllocation <= 0) {
        newWsAllocation = Math.min(remainingDistributableGb, 20);
      }

      if (newWsAllocation < MIN_DISTRIBUTED_WS_GB) {
        return NextResponse.json(
          {
            error: 'MINIMUM_10GB_REQUIRED',
            message: `Each secondary workspace must receive at least ${MIN_DISTRIBUTED_WS_GB} GB of storage.`,
          },
          { status: 400 }
        );
      }

      if (newWsAllocation > remainingDistributableGb) {
        return NextResponse.json(
          {
            error: 'PRIMARY_50PCT_MINIMUM_VIOLATION',
            message: `Creator's primary workspace must keep at least 50% (${minPrimaryGb} GB) of your ${tierQuotaGb} GB plan. You can allocate at most ${remainingDistributableGb} GB more across secondary workspaces.`,
          },
          { status: 400 }
        );
      }

      const primaryWs = wsList[0];
      const nextPrimaryStorage = Math.max(minPrimaryGb, tierQuotaGb - existingSecondarySum - newWsAllocation);
      if (primaryWs) {
        await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(nextPrimaryStorage, primaryWs.id).run();
      }

      const adminEmail = String(body.adminEmail || userEmail).trim().toLowerCase() || userEmail;
      const baseSlug = wsName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
      const wsSlug = `${baseSlug || 'workspace'}-${Math.random().toString(36).substring(2, 7)}`;
      const wsId = 'ws_' + uuidv4().replace(/-/g, '').substring(0, 16);

      await db.prepare(`
        INSERT INTO workspaces (id, name, slug, owner_id, admin_email, storage_allocation_gb)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(wsId, wsName, wsSlug, userEmail, adminEmail, newWsAllocation).run();

      await db.prepare(`
        INSERT INTO workspace_members (id, workspace_id, user_id, role)
        VALUES (?, ?, ?, 'owner')
      `).bind('wm_' + uuidv4().replace(/-/g, '').substring(0, 16), wsId, userEmail).run();

      if (adminEmail !== userEmail && adminEmail.includes('@')) {
        await db.prepare(`
          INSERT OR IGNORE INTO workspace_members (id, workspace_id, user_id, role)
          VALUES (?, ?, ?, 'admin')
        `).bind('wm_' + uuidv4().replace(/-/g, '').substring(0, 16), wsId, adminEmail).run();
      }

      const response = NextResponse.json({
        success: true,
        workspace: {
          id: wsId,
          name: wsName,
          slug: wsSlug,
          owner_id: userEmail,
          admin_email: adminEmail,
          storage_allocation_gb: newWsAllocation,
          role: 'owner'
        }
      });

      // Switch active workspace to newly created one
      response.cookies.set('stealth_active_workspace', wsId, {
        path: '/',
        sameSite: 'lax',
        maxAge: 365 * 24 * 3600
      });

      return response;
    }

    // Action 2: Reallocate storage or update workspace settings (Name, Admin Email, Storage Split)
    if (action === 'reallocate' || action === 'update_settings') {
      const targetId = String(workspaceId || '');
      const wsListRes: any = await db.prepare(`
        SELECT w.id, w.name, w.owner_id, COALESCE(NULLIF(w.admin_email, ''), w.owner_id) as admin_email, w.storage_allocation_gb, COALESCE(w.block_sso, 0) as block_sso, wm.role
        FROM workspaces w
        JOIN workspace_members wm ON w.id = wm.workspace_id
        WHERE LOWER(wm.user_id) = ?
        ORDER BY w.created_at ASC
      `).bind(userEmail).all();
      const wsList = wsListRes.results || [];
      if (wsList.length === 0) {
        return NextResponse.json({ error: 'No workspaces found.' }, { status: 404 });
      }
      const minPrimaryGb = computePrimaryMinimumGb(tierQuotaGb);

      if (action === 'update_settings') {
        const idx = wsList.findIndex((w: any) => w.id === targetId);
        if (idx === -1) {
          return NextResponse.json({ error: 'Workspace not found.' }, { status: 404 });
        }
        const target = wsList[idx];
        const isAdminOrOwner = target.role === 'owner' || target.role === 'admin' || String(target.admin_email || '').toLowerCase() === userEmail;
        if (!isAdminOrOwner) {
          return NextResponse.json({ error: 'Only workspace owners or admins can update workspace settings.' }, { status: 403 });
        }

        const nextName = String(body.name || target.name || '').trim();
        if (!nextName) {
          return NextResponse.json({ error: 'Workspace name cannot be empty.' }, { status: 400 });
        }

        const nextAdminEmail = String(body.adminEmail || userEmail).trim().toLowerCase();
        if (!nextAdminEmail || !nextAdminEmail.includes('@')) {
          return NextResponse.json({ error: 'Valid workspace admin email is required.' }, { status: 400 });
        }

        // Prevent bypassing per-workspace user cap via adminEmail reassignment
        if (nextAdminEmail !== userEmail) {
          const alreadyMember: any = await db
            .prepare(`SELECT id FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?`)
            .bind(target.id, nextAdminEmail)
            .first();
          if (!alreadyMember) {
            const targetOwnerEmail = String(target.owner_id || userEmail).trim().toLowerCase();
            const ownerQuota = targetOwnerEmail === userEmail
              ? quotaSummary
              : await getUnifiedVaultStorageSummary(db, targetOwnerEmail);
            const cntRow: any = await db
              .prepare(`SELECT COUNT(*) as cnt FROM workspace_members WHERE workspace_id = ?`)
              .bind(target.id)
              .first();
            if (Number(cntRow?.cnt || 1) >= ownerQuota.maxUsersPerWorkspace) {
              return NextResponse.json(
                {
                  error: 'WORKSPACE_USER_LIMIT_REACHED',
                  message: `Adding a new workspace admin requires an available user seat (${ownerQuota.tierName} limit: ${ownerQuota.maxUsersPerWorkspace} user(s) per workspace). Upgrade your plan to add more members.`,
                },
                { status: 403 }
              );
            }
            const alreadyInOwnerPool: any = await db
              .prepare(`
                SELECT wm.id FROM workspace_members wm
                JOIN workspaces w ON w.id = wm.workspace_id
                WHERE LOWER(w.owner_id) = ? AND LOWER(wm.user_id) = ?
                LIMIT 1
              `)
              .bind(targetOwnerEmail, nextAdminEmail)
              .first();
            if (!alreadyInOwnerPool) {
              const totalDistinctRow: any = await db
                .prepare(`
                  SELECT COUNT(DISTINCT LOWER(wm.user_id)) as cnt
                  FROM workspace_members wm
                  JOIN workspaces w ON w.id = wm.workspace_id
                  WHERE LOWER(w.owner_id) = ?
                `)
                .bind(targetOwnerEmail)
                .first();
              const distinctUsers = Number(totalDistinctRow?.cnt || 1);
              if (distinctUsers >= ownerQuota.maxTotalUsers) {
                return NextResponse.json(
                  {
                    error: 'WORKSPACE_USER_LIMIT_REACHED',
                    message: `${ownerQuota.tierName} (${ownerQuota.seats} seat${ownerQuota.seats > 1 ? 's' : ''}) allows at most ${ownerQuota.maxTotalUsers} total distinct user(s) across all ${ownerQuota.maxWorkspaces} workspaces (${distinctUsers}/${ownerQuota.maxTotalUsers} active).`,
                  },
                  { status: 403 }
                );
              }
            }
          }
        }

        if (typeof body.storageAllocationGb !== 'undefined' && wsList.length > 1) {
          const requestedGb = Number(body.storageAllocationGb);
          if (isNaN(requestedGb)) {
            return NextResponse.json({ error: 'Invalid storage allocation value.' }, { status: 400 });
          }

          if (idx === 0) {
            if (requestedGb < minPrimaryGb || requestedGb > tierQuotaGb) {
              return NextResponse.json(
                {
                  error: 'PRIMARY_50PCT_MINIMUM_VIOLATION',
                  message: `Primary workspace storage must stay between ${minPrimaryGb} GB (50% minimum) and ${tierQuotaGb} GB.`,
                },
                { status: 400 }
              );
            }
            const secondarySum = wsList.slice(1).reduce((s: number, w: any) => s + (Number(w.storage_allocation_gb) || MIN_DISTRIBUTED_WS_GB), 0);
            if (requestedGb + secondarySum > tierQuotaGb) {
              return NextResponse.json(
                {
                  error: 'STORAGE_QUOTA_EXCEEDED',
                  message: `Primary (${requestedGb} GB) + secondary workspaces (${secondarySum} GB) exceed your ${tierQuotaGb} GB plan.`,
                },
                { status: 400 }
              );
            }
            await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(requestedGb, target.id).run();
          } else {
            if (requestedGb < MIN_DISTRIBUTED_WS_GB) {
              return NextResponse.json(
                {
                  error: 'MINIMUM_10GB_REQUIRED',
                  message: `Distributed workspaces require a minimum of ${MIN_DISTRIBUTED_WS_GB} GB.`,
                },
                { status: 400 }
              );
            }
            const otherSecondarySum = wsList
              .slice(1)
              .filter((w: any) => w.id !== target.id)
              .reduce((s: number, w: any) => s + (Number(w.storage_allocation_gb) || MIN_DISTRIBUTED_WS_GB), 0);
            const maxPrimaryCanGive = tierQuotaGb - minPrimaryGb;
            if (otherSecondarySum + requestedGb > maxPrimaryCanGive) {
              return NextResponse.json(
                {
                  error: 'PRIMARY_50PCT_MINIMUM_VIOLATION',
                  message: `Primary creator workspace must retain at least 50% (${minPrimaryGb} GB). Maximum allowed here is ${Math.max(0, maxPrimaryCanGive - otherSecondarySum)} GB.`,
                },
                { status: 400 }
              );
            }
            const newPrimaryGb = tierQuotaGb - (otherSecondarySum + requestedGb);
            await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(requestedGb, target.id).run();
            await db.prepare(`UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?`).bind(newPrimaryGb, wsList[0].id).run();
          }
        }

        const nextBlockSso =
          typeof body.blockSso !== 'undefined'
            ? body.blockSso
              ? 1
              : 0
            : Number(target.block_sso || 0);

        await db
          .prepare(`UPDATE workspaces SET name = ?, admin_email = ?, block_sso = ? WHERE id = ?`)
          .bind(nextName, nextAdminEmail, nextBlockSso, target.id)
          .run();

        if (nextAdminEmail !== userEmail) {
          await db
            .prepare(`
              INSERT INTO workspace_members (id, workspace_id, user_id, role)
              VALUES (?, ?, ?, 'admin')
              ON CONFLICT(workspace_id, user_id) DO UPDATE SET role = CASE WHEN role = 'owner' THEN 'owner' ELSE 'admin' END
            `)
            .bind('wm_' + uuidv4().replace(/-/g, '').substring(0, 16), target.id, nextAdminEmail)
            .run();
        }

        return NextResponse.json({ success: true, message: `Saved workspace settings for "${nextName}".` });
      }

      const allocations: Array<{ workspaceId: string; storageGb: number }> = body.allocations || [];
      if (!Array.isArray(allocations) || allocations.length === 0) {
        return NextResponse.json({ error: 'Allocations array required.' }, { status: 400 });
      }

      const primaryAlloc = allocations.find((a) => a.workspaceId === wsList[0].id);
      if (primaryAlloc && Number(primaryAlloc.storageGb) < minPrimaryGb) {
        return NextResponse.json({ error: `Primary workspace must keep at least 50% (${minPrimaryGb} GB).` }, { status: 400 });
      }
      for (const a of allocations) {
        if (a.workspaceId !== wsList[0].id && Number(a.storageGb) < MIN_DISTRIBUTED_WS_GB) {
          return NextResponse.json({ error: `Secondary workspaces require at least ${MIN_DISTRIBUTED_WS_GB} GB each.` }, { status: 400 });
        }
      }

      const total = allocations.reduce((acc, a) => acc + (Number(a.storageGb) || 0), 0);
      if (total > tierQuotaGb) {
        return NextResponse.json({ error: `Total allocated storage (${total} GB) exceeds collective quota (${tierQuotaGb} GB).` }, { status: 400 });
      }

      for (const item of allocations) {
        await db.prepare(`
          UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?
        `).bind(Math.max(1, Number(item.storageGb)), item.workspaceId).run();
      }

      return NextResponse.json({ success: true, message: 'Workspaces storage reallocated successfully.' });
    }

    // Action 3: Invite team member to workspace
    if (action === 'invite') {
      const targetEmail = (email || '').trim().toLowerCase();
      if (!targetEmail || !targetEmail.includes('@')) {
        return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
      }

      const targetWsId = workspaceId || req.cookies.get('stealth_active_workspace')?.value;
      if (!targetWsId) {
        return NextResponse.json({ error: 'Workspace context missing.' }, { status: 400 });
      }

      // Verify inviter is owner or admin in this workspace & check owner's subscription seat limit
      const wsContext: any = await db
        .prepare(`
          SELECT w.owner_id, COALESCE(NULLIF(w.admin_email, ''), w.owner_id) as admin_email, wm.role
          FROM workspaces w
          JOIN workspace_members wm ON w.id = wm.workspace_id
          WHERE w.id = ? AND LOWER(wm.user_id) = ?
        `)
        .bind(targetWsId, userEmail)
        .first();

      const isWsAdmin = wsContext && (wsContext.role === 'owner' || wsContext.role === 'admin' || String(wsContext.admin_email || '').toLowerCase() === userEmail);
      if (!isWsAdmin) {
        return NextResponse.json({ error: 'Only workspace owners or admins can invite new members.' }, { status: 403 });
      }

      const targetOwnerEmail = String(wsContext.owner_id || userEmail).trim().toLowerCase();
      const ownerQuota = targetOwnerEmail === userEmail
        ? quotaSummary
        : await getUnifiedVaultStorageSummary(db, targetOwnerEmail);

      // Enforce per-workspace user capacity from the workspace owner's subscription tier
      const countRow: any = await db
        .prepare(`SELECT COUNT(*) as cnt FROM workspace_members WHERE workspace_id = ?`)
        .bind(targetWsId)
        .first();
      const currentMembersCount = Number(countRow?.cnt || 1);
      if (currentMembersCount >= ownerQuota.maxUsersPerWorkspace) {
        return NextResponse.json(
          {
            error: 'WORKSPACE_USER_LIMIT_REACHED',
            message: `${ownerQuota.tierName} plan supports up to ${ownerQuota.maxUsersPerWorkspace} user(s) per workspace (${currentMembersCount}/${ownerQuota.maxUsersPerWorkspace} active). Upgrade plan to invite more team members.`,
          },
          { status: 403 }
        );
      }

      // Check if already a member
      const existingMember: any = await db.prepare(`
        SELECT id FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?
      `).bind(targetWsId, targetEmail).first();

      if (existingMember) {
        return NextResponse.json({ error: 'User is already a member of this workspace.' }, { status: 409 });
      }

      // Enforce total distinct user limit across all workspaces owned by targetOwnerEmail (e.g. Starter 2 seats = max 10 distinct users across 6 workspaces)
      const alreadyInOwnerPool: any = await db
        .prepare(`
          SELECT wm.id FROM workspace_members wm
          JOIN workspaces w ON w.id = wm.workspace_id
          WHERE LOWER(w.owner_id) = ? AND LOWER(wm.user_id) = ?
          LIMIT 1
        `)
        .bind(targetOwnerEmail, targetEmail)
        .first();
      if (!alreadyInOwnerPool) {
        const distinctRow: any = await db
          .prepare(`
            SELECT COUNT(DISTINCT LOWER(wm.user_id)) as cnt
            FROM workspace_members wm
            JOIN workspaces w ON w.id = wm.workspace_id
            WHERE LOWER(w.owner_id) = ?
          `)
          .bind(targetOwnerEmail)
          .first();
        const distinctUsersCount = Number(distinctRow?.cnt || 1);
        if (distinctUsersCount >= ownerQuota.maxTotalUsers) {
          return NextResponse.json(
            {
              error: 'WORKSPACE_USER_LIMIT_REACHED',
              message: `${ownerQuota.tierName} (${ownerQuota.seats} seat${ownerQuota.seats > 1 ? 's' : ''}) allows up to ${ownerQuota.maxTotalUsers} total user(s) across ${ownerQuota.maxWorkspaces} workspaces (${distinctUsersCount}/${ownerQuota.maxTotalUsers} used). Upgrade or add a seat to invite more users.`,
            },
            { status: 403 }
          );
        }
      }

      const inviteToken = 'inv_' + uuidv4().replace(/-/g, '');
      const inviteId = 'invi_' + uuidv4().replace(/-/g, '').substring(0, 16);
      const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

      await db.prepare(`
        INSERT INTO workspace_invitations (id, workspace_id, email, role, token, invited_by, status, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
      `).bind(inviteId, targetWsId, targetEmail, role, inviteToken, userEmail, expiresAt).run();

      const newMemberId = 'wm_' + uuidv4().replace(/-/g, '').substring(0, 16);
      await db.prepare(`
        INSERT OR IGNORE INTO workspace_members (id, workspace_id, user_id, role)
        VALUES (?, ?, ?, ?)
      `).bind(newMemberId, targetWsId, targetEmail, role).run();

      return NextResponse.json({
        success: true,
        message: `Invitation dispatched to ${targetEmail}`,
        invitation: {
          id: inviteId,
          email: targetEmail,
          role,
          token: inviteToken,
          expires_at: expiresAt
        }
      });
    }

    // Action 3.5: Remove member or revoke invitation
    if (action === 'remove_member') {
      const targetWsId = String(workspaceId || '');
      const targetEmail = String(email || '').trim().toLowerCase();
      if (!targetWsId || !targetEmail) {
        return NextResponse.json({ error: 'Workspace ID and member email required.' }, { status: 400 });
      }
      const actor: any = await db
        .prepare(`SELECT role FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?`)
        .bind(targetWsId, userEmail)
        .first();
      if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
        return NextResponse.json({ error: 'Only workspace owners or admins can remove members.' }, { status: 403 });
      }
      const targetRow: any = await db
        .prepare(`SELECT role FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?`)
        .bind(targetWsId, targetEmail)
        .first();
      if (!targetRow) {
        return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
      }
      if (targetRow.role === 'owner') {
        return NextResponse.json({ error: 'Workspace owner cannot be removed.' }, { status: 400 });
      }
      await db.prepare(`DELETE FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?`).bind(targetWsId, targetEmail).run();
      await db.prepare(`DELETE FROM workspace_invitations WHERE workspace_id = ? AND LOWER(email) = ?`).bind(targetWsId, targetEmail).run();
      return NextResponse.json({ success: true, message: `Removed ${targetEmail} from workspace.` });
    }

    if (action === 'revoke_invite') {
      const targetWsId = String(workspaceId || '');
      const inviteId = String(body.inviteId || '');
      if (!targetWsId || !inviteId) {
        return NextResponse.json({ error: 'Workspace ID and inviteId required.' }, { status: 400 });
      }
      const actor: any = await db
        .prepare(`SELECT role FROM workspace_members WHERE workspace_id = ? AND LOWER(user_id) = ?`)
        .bind(targetWsId, userEmail)
        .first();
      if (!actor || (actor.role !== 'owner' && actor.role !== 'admin')) {
        return NextResponse.json({ error: 'Only workspace owners or admins can revoke invitations.' }, { status: 403 });
      }
      await db.prepare(`DELETE FROM workspace_invitations WHERE id = ? AND workspace_id = ?`).bind(inviteId, targetWsId).run();
      return NextResponse.json({ success: true, message: 'Invitation revoked.' });
    }

    // Action 4: Switch active workspace
    if (action === 'switch') {
      if (!workspaceId) {
        return NextResponse.json({ error: 'Workspace ID required.' }, { status: 400 });
      }

      const valid: any = await db.prepare(`
        SELECT id FROM workspace_members WHERE workspace_id = ? AND user_id = ?
      `).bind(workspaceId, userEmail).first();

      if (!valid) {
        return NextResponse.json({ error: 'You are not a member of this workspace.' }, { status: 403 });
      }

      const response = NextResponse.json({ success: true, activeWorkspaceId: workspaceId });
      response.cookies.set('stealth_active_workspace', workspaceId, {
        path: '/',
        sameSite: 'lax',
        maxAge: 365 * 24 * 3600
      });
      return response;
    }

    // Action 4.5: Full Dead-Man Workspace Wipe & Key Reset (preserves workspace shell, erases all encrypted records)
    if (action === 'wipe_workspace') {
      const targetWorkspaceId =
        workspaceId ||
        req.cookies.get('stealth_active_workspace')?.value ||
        null;

      const userWsRow: any = targetWorkspaceId
        ? await db.prepare(`
            SELECT w.id FROM workspaces w
            JOIN workspace_members wm ON w.id = wm.workspace_id
            WHERE w.id = ? AND wm.user_id = ?
          `).bind(targetWorkspaceId, userEmail).first()
        : await db.prepare(`
            SELECT w.id FROM workspaces w
            JOIN workspace_members wm ON w.id = wm.workspace_id
            WHERE wm.user_id = ?
            ORDER BY w.created_at ASC
          `).bind(userEmail).first();

      const resolvedWorkspaceId = userWsRow?.id || targetWorkspaceId;
      if (resolvedWorkspaceId) {
        await wipeWorkspaceScopedData(db, resolvedWorkspaceId, userEmail);
      }

      return NextResponse.json({
        success: true,
        workspaceId: resolvedWorkspaceId,
        message: 'Workspace wiped and zero-knowledge enclave reset.',
      });
    }

    // Action 5: Delete workspace & wipe all associated tenant data (recreates empty workspace if deleting user's only workspace)
    if (action === 'delete') {
      if (!workspaceId) {
        return NextResponse.json({ error: 'Workspace ID is required for deletion.' }, { status: 400 });
      }

      const userWorkspacesQuery: any = await db.prepare(`
        SELECT w.id, w.name, w.owner_id, COALESCE(NULLIF(w.admin_email, ''), w.owner_id) as admin_email, COALESCE(w.storage_allocation_gb, ?) as storage_allocation_gb, wm.role
        FROM workspaces w
        JOIN workspace_members wm ON w.id = wm.workspace_id
        WHERE LOWER(wm.user_id) = ?
        ORDER BY w.created_at ASC
      `).bind(tierQuotaGb, userEmail).all();

      const wsList = userWorkspacesQuery.results || [];
      const targetWs = wsList.find((w: any) => w.id === workspaceId);
      if (!targetWs) {
        return NextResponse.json({ error: 'Workspace not found.' }, { status: 404 });
      }

      const isAuthorizedAdmin =
        targetWs.role === 'owner' ||
        targetWs.role === 'admin' ||
        String(targetWs.admin_email || '').toLowerCase() === userEmail;
      if (!isAuthorizedAdmin) {
        return NextResponse.json({ error: 'Only the workspace owner or admin can delete this workspace.' }, { status: 403 });
      }

      // Single/Only Workspace Deletion: permanently destroy all files & data, delete workspace, and recreate a clean empty workspace
      if (wsList.length === 1) {
        await wipeWorkspaceScopedData(db, workspaceId, userEmail);
        for (const t of ['workspace_invitations', 'workspace_members']) {
          try { await db.prepare(`DELETE FROM ${t} WHERE workspace_id = ?`).bind(workspaceId).run(); } catch {}
        }
        await db.prepare(`DELETE FROM workspaces WHERE id = ?`).bind(workspaceId).run();

        const freshName = `${userEmail.split('@')[0]}'s Workspace`;
        const freshSlug = `${userEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '-')}-ws-${Math.random().toString(36).substring(2, 6)}`;
        const freshWsId = 'ws_' + uuidv4().replace(/-/g, '').substring(0, 16);

        await db.prepare(`
          INSERT INTO workspaces (id, name, slug, owner_id, admin_email, storage_allocation_gb)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(freshWsId, freshName, freshSlug, userEmail, userEmail, tierQuotaGb).run();

        await db.prepare(`
          INSERT INTO workspace_members (id, workspace_id, user_id, role)
          VALUES (?, ?, ?, 'owner')
        `).bind('wm_' + uuidv4().replace(/-/g, '').substring(0, 16), freshWsId, userEmail).run();

        const response = NextResponse.json({
          success: true,
          recreatedEmpty: true,
          message: `Workspace "${targetWs.name}" and all files/records were permanently deleted. A brand-new empty workspace (${tierQuotaGb} GB) has been created with zero recoverable data.`,
          activeWorkspaceId: freshWsId,
          defaultWorkspaceName: freshName,
        });
        response.cookies.set('stealth_active_workspace', freshWsId, {
          path: '/',
          sameSite: 'lax',
          maxAge: 365 * 24 * 3600,
        });
        return response;
      }

      const defaultWorkspace = wsList[0];
      if (defaultWorkspace.id === workspaceId) {
        return NextResponse.json(
          { error: 'Please delete secondary workspaces first before resetting and deleting your primary workspace.' },
          { status: 400 }
        );
      }

      const freedStorageGb = Number(targetWs.storage_allocation_gb) || 0;

      // Wipe secondary workspace tenant data cleanly
      await wipeWorkspaceScopedData(db, workspaceId);
      for (const t of ['workspace_invitations', 'workspace_members']) {
        try { await db.prepare(`DELETE FROM ${t} WHERE workspace_id = ?`).bind(workspaceId).run(); } catch {}
      }
      await db.prepare(`DELETE FROM workspaces WHERE id = ?`).bind(workspaceId).run();

      // Return freed storage capacity to default workspace up to tier quota
      const updatedDefaultStorage = Math.min(tierQuotaGb, (Number(defaultWorkspace.storage_allocation_gb) || 0) + freedStorageGb);
      await db.prepare(`
        UPDATE workspaces SET storage_allocation_gb = ? WHERE id = ?
      `).bind(updatedDefaultStorage, defaultWorkspace.id).run();

      const response = NextResponse.json({
        success: true,
        recreatedEmpty: false,
        message: `Workspace "${targetWs.name}" and all associated data permanently erased. Storage returned to default workspace.`,
        activeWorkspaceId: defaultWorkspace.id,
        defaultWorkspaceName: defaultWorkspace.name
      });

      response.cookies.set('stealth_active_workspace', defaultWorkspace.id, {
        path: '/',
        sameSite: 'lax',
        maxAge: 365 * 24 * 3600
      });

      return response;
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}
