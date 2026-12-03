import { describe, expect, it } from 'vitest';
import { getAllFrontendCorePages, DEFAULT_HOME_SECTIONS } from '@/lib/cmsPageCatalog';
import { computeContentScores, countWordsAndChars, extractHeadingOutline } from '@/lib/cmsScoring';
import { validatePublishGateAndRbac, resolveEffectiveCmsActorRole } from '@/lib/cmsAuditHelper';

describe('CMS All-Pages Catalog, 7-Tab SEO/AEO/GEO Scoring & RBAC Publish Gate', () => {
  it('EVERY single one of the 29 local frontend pages scores >= 85 on SEO, AEO & GEO and is readyToPublish', () => {
    const pages = getAllFrontendCorePages();
    expect(pages.length).toBe(29);
    for (const p of pages) {
      const sc = computeContentScores(p, 'page');
      expect(sc.seoScore, `SEO failed for ${p.route_path}`).toBeGreaterThanOrEqual(85);
      expect(sc.aeoScore, `AEO failed for ${p.route_path}`).toBeGreaterThanOrEqual(85);
      expect(sc.geoScore, `GEO failed for ${p.route_path}`).toBeGreaterThanOrEqual(85);
      expect(sc.readyToPublish, `Publish gate failed for ${p.route_path}: ${sc.blockers.join(', ')}`).toBe(true);
    }
    const home = pages.find((p) => p.route_path === '/')!;
    const homeSections = JSON.parse(home.sections_json || '{}');
    expect(homeSections.h1Line1).toBe(DEFAULT_HOME_SECTIONS.h1Line1);
    expect(homeSections.featureBoxes).toHaveLength(4);
  });

  it('includes all 29 active local site pages and excludes legacy unlinked routes', () => {
    const pages = getAllFrontendCorePages();
    const routes = new Set(pages.map((p) => p.route_path));
    for (const requiredRoute of [
      '/',
      '/pricing',
      '/about',
      '/contact',
      '/solutions',
      '/docs',
      '/status',
      '/blog',
      '/legal',
      '/terms',
      '/privacy',
      '/dpa',
      '/cookie-policy',
      '/products/vault',
      '/products/relay',
      '/products/sign',
    ]) {
      expect(routes.has(requiredRoute)).toBe(true);
    }
    for (const legacyRoute of ['/features', '/compare', '/case-studies', '/industries', '/roadmap']) {
      expect(routes.has(legacyRoute)).toBe(false);
    }
  });

  it('Stealth Vault benchmark page passes >= 85 SEO, AEO, and GEO and is ready to publish', () => {
    const vault = getAllFrontendCorePages().find((p) => p.route_path === '/products/vault')!;
    expect(vault).toBeTruthy();
    expect(vault.slug).toBe('products/vault');
    expect(vault.focus_keyword).toBe('encrypted drive alternative');
    expect(vault.h1_title).toBe('Stealth Vault — Files No One Can Open');

    const scores = computeContentScores(vault, 'page');
    expect(scores.seoScore).toBeGreaterThanOrEqual(85);
    expect(scores.aeoScore).toBeGreaterThanOrEqual(85);
    expect(scores.geoScore).toBeGreaterThanOrEqual(85);
    expect(scores.readyToPublish).toBe(true);
  });

  it('extracts word/char counts and H1/H2/H3 outline accurately', () => {
    const body = '# Main\n\nHello world from zero trace.\n\n## Can AI read this?\n\nNo AI can inspect local keys.';
    const stats = countWordsAndChars(body);
    expect(stats.words).toBeGreaterThan(10);
    expect(stats.chars).toBeGreaterThan(50);

    const outline = extractHeadingOutline(body);
    expect(outline).toEqual([
      { level: 1, text: 'Main' },
      { level: 2, text: 'Can AI read this?' },
    ]);
  });

  it('blocks publishing if any score < 70 or if actor is Content Admin / Viewer', () => {
    const thinPage = {
      title: 'Thin Draft',
      slug: 'thin-draft',
      content: 'Short text.',
      who_can_edit: 'content_admin',
    };

    const blockedByScore = validatePublishGateAndRbac({
      row: thinPage,
      targetStatus: 'published',
      mode: 'page',
      actorRole: 'SUPER_ADMIN',
    });
    expect(blockedByScore.allowed).toBe(false);
    if (!blockedByScore.allowed) {
      expect(blockedByScore.status).toBe(400);
      expect(blockedByScore.error).toContain('minimum score >= 70/100');
    }

    const vault = getAllFrontendCorePages().find((p) => p.route_path === '/products/vault')!;
    const blockedByContentAdmin = validatePublishGateAndRbac({
      row: { ...vault, who_can_edit: 'content_admin' },
      targetStatus: 'published',
      mode: 'page',
      actorRole: resolveEffectiveCmsActorRole('SUPER_ADMIN', 'SUPPORT'),
      existingWhoCanEdit: 'content_admin',
    });
    expect(blockedByContentAdmin.allowed).toBe(false);
    if (!blockedByContentAdmin.allowed) {
      expect(blockedByContentAdmin.status).toBe(403);
      expect(blockedByContentAdmin.error).toContain('Approval Required');
    }

    const allowedForSuperAdmin = validatePublishGateAndRbac({
      row: vault,
      targetStatus: 'published',
      mode: 'page',
      actorRole: 'SUPER_ADMIN',
    });
    expect(allowedForSuperAdmin.allowed).toBe(true);
  });
});
