import { computeContentScores } from './cmsScoring';

const AUDITED_FIELDS = [
  'title',
  'h1_title',
  'slug',
  'route_path',
  'status',
  'approval_status',
  'content',
  'hero_subtitle',
  'excerpt',
  'content_language',
  'visibility',
  'ownership_user_id',
  'bylines',
  'expires_at',
  'who_can_edit',
  'categories',
  'tags',
  'meta_title',
  'meta_description',
  'focus_keyword',
  'secondary_keywords',
  'canonical_url',
  'noindex',
  'aeo_answer_box',
  'aeo_h2_questions',
  'aeo_faqs_json',
  'aeo_has_table_or_list',
  'aeo_speakable',
  'aeo_howto_steps_json',
  'geo_summary',
  'geo_definition',
  'geo_facts_json',
  'geo_entity',
  'geo_quotable_line',
  'author_name',
  'author_role',
  'author_bio',
  'og_title',
  'og_description',
  'og_image',
  'featured_image',
  'twitter_card',
  'social_avatar',
  'sections_json',
];

export function slugifyMultiSegment(input: string, allowSlash = false): string {
  const s = String(input || '').trim().toLowerCase();
  if (!allowSlash || !s.includes('/')) {
    return (
      s
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `item-${Date.now().toString(36)}`
    );
  }
  return (
    s
      .split('/')
      .map((seg) => seg.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''))
      .filter(Boolean)
      .join('/') || `item-${Date.now().toString(36)}`
  );
}

export async function recordCmsRevisionAndFieldAudit(params: {
  db: any;
  entityType: 'page' | 'post';
  entityId: string;
  title: string;
  status: string;
  previousRow: any | null;
  nextRow: any;
  changedBy: string;
  changedRole: string;
}) {
  const { db, entityType, entityId, title, status, previousRow, nextRow, changedBy, changedRole } = params;

  try {
    const revId = `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await db
      .prepare(
        `INSERT INTO cms_page_revisions (id, entity_type, entity_id, title, status, snapshot_json, saved_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(revId, entityType, entityId, title, status, JSON.stringify(nextRow), changedBy)
      .run();
  } catch {}

  if (!previousRow) {
    try {
      const audId = `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await db
        .prepare(
          `INSERT INTO cms_field_audit_logs (id, entity_type, entity_id, entity_title, field_name, old_value, new_value, changed_by, changed_role)
           VALUES (?, ?, ?, ?, 'created', '', ?, ?, ?)`
        )
        .bind(audId, entityType, entityId, title, `${title} (${status})`, changedBy, changedRole)
        .run();
    } catch {}
    return;
  }

  for (const field of AUDITED_FIELDS) {
    const oldVal = previousRow[field] !== undefined && previousRow[field] !== null ? String(previousRow[field]) : '';
    const newVal = nextRow[field] !== undefined && nextRow[field] !== null ? String(nextRow[field]) : '';
    if (oldVal !== newVal) {
      try {
        const audId = `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        await db
          .prepare(
            `INSERT INTO cms_field_audit_logs (id, entity_type, entity_id, entity_title, field_name, old_value, new_value, changed_by, changed_role)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            audId,
            entityType,
            entityId,
            title,
            field,
            oldVal.slice(0, 280),
            newVal.slice(0, 280),
            changedBy,
            changedRole
          )
          .run();
      } catch {}
    }
  }
}

export function resolveEffectiveCmsActorRole(
  sessionRole: string,
  requestedSimulatedRole?: string | null
): 'SUPER_ADMIN' | 'CONTENT_ADMIN' | 'VIEWER' {
  const real = String(sessionRole || 'SUPER_ADMIN').toUpperCase();
  const sim = String(requestedSimulatedRole || '').toUpperCase();

  // Simulated role can ONLY restrict downward, never elevate real clearance
  if (sim === 'VIEWER') return 'VIEWER';
  if (sim === 'SUPPORT' || sim === 'FINANCE' || sim === 'ADMIN' || sim === 'CONTENT_ADMIN') {
    return real === 'VIEWER' ? 'VIEWER' : 'CONTENT_ADMIN';
  }
  if (real === 'VIEWER') return 'VIEWER';
  if (real === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  return 'CONTENT_ADMIN';
}

export function validatePublishGateAndRbac(params: {
  row: any;
  targetStatus: string;
  mode: 'page' | 'post';
  actorRole: 'SUPER_ADMIN' | 'CONTENT_ADMIN' | 'VIEWER';
  existingWhoCanEdit?: string;
}): { allowed: true; scores: ReturnType<typeof computeContentScores> } | { allowed: false; status: number; error: string } {
  const { row, targetStatus, mode, actorRole, existingWhoCanEdit } = params;

  if (actorRole === 'VIEWER') {
    return {
      allowed: false,
      status: 403,
      error: 'Read-Only Viewer role cannot modify or publish CMS pages.',
    };
  }

  const editScope = String(existingWhoCanEdit || row.who_can_edit || 'super_admin');
  if (editScope === 'super_admin' && actorRole !== 'SUPER_ADMIN') {
    return {
      allowed: false,
      status: 403,
      error: 'This page is restricted to Super Admin editors ("Who can edit: Super Admin"). Switch role or ask Super Admin to grant Content Admin permission.',
    };
  }
  if (editScope === 'viewer' && actorRole !== 'SUPER_ADMIN') {
    return {
      allowed: false,
      status: 403,
      error: 'Page editing is locked for non-Super Admin roles.',
    };
  }

  const scores = computeContentScores(row, mode);

  if (targetStatus === 'published') {
    if (actorRole !== 'SUPER_ADMIN') {
      return {
        allowed: false,
        status: 403,
        error: 'Approval Required: Content Admin changes must be saved as Draft or Submitted for Review; only Super Admin can Approve & Publish.',
      };
    }
    if (!scores.readyToPublish) {
      return {
        allowed: false,
        status: 400,
        error: `Publish blocked — all 7 tabs & minimum score >= 70/100 required (${scores.blockers.join('; ')})`,
      };
    }
  }

  return { allowed: true, scores };
}
