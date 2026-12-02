import type { CmsFaqItem, CmsGeoFact, CmsHowToStep, CmsOutlineHeading } from './cmsTypes';

export interface ContentStats {
  words: number;
  chars: number;
  readingMinutes: number;
}

export interface ScoreCheckItem {
  tab: 'content' | 'seo' | 'aeo' | 'geo' | 'social' | 'settings';
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  hint?: string;
}

export interface ContentScoreResult {
  seoScore: number;
  aeoScore: number;
  geoScore: number;
  overallScore: number;
  socialReady: boolean;
  settingsReady: boolean;
  contentReady: boolean;
  allTabsFilled: boolean;
  readyToPublish: boolean;
  blockers: string[];
  checks: ScoreCheckItem[];
}

export function stripMarkupForCount(input: string): string {
  return String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>|[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWordsAndChars(input: string): ContentStats {
  const plain = stripMarkupForCount(input);
  const chars = plain.length;
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes };
}

export function extractHeadingOutline(content: string): CmsOutlineHeading[] {
  const headings: CmsOutlineHeading[] = [];
  const raw = String(content || '');

  // Match Markdown headings (#, ##, ###) and HTML headings (<h1>..<h3>)
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    const mdMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (mdMatch) {
      headings.push({
        level: mdMatch[1].length as 1 | 2 | 3,
        text: mdMatch[2].replace(/[*_`]/g, '').trim(),
      });
    }
  }

  const htmlRegex = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = htmlRegex.exec(raw)) !== null) {
    const level = Number(m[1]) as 1 | 2 | 3;
    const text = stripMarkupForCount(m[2]);
    if (text) headings.push({ level, text });
  }

  return headings;
}

export function safeJsonParseArray<T>(val: any): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val !== 'string' || !val.trim()) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Computes transparent 0-100 SEO, AEO, and GEO scores plus 7-tab completeness
 * for any CMS Page or Blog Post. Publishing is gated when any score < 70 or required tabs are incomplete.
 */
export function computeContentScores(item: any, mode: 'page' | 'post' = 'page'): ContentScoreResult {
  const checks: ScoreCheckItem[] = [];
  const stats = countWordsAndChars(item?.content || '');
  const title = String(item?.title || '').trim();
  const h1Title = String(item?.h1_title || title).trim();
  const slug = String(item?.slug || '').trim();
  const contentPlain = stripMarkupForCount(item?.content || '').toLowerCase();

  // -------------------------------------------------------------------------
  // 1. SEO SCORE (/100)
  // -------------------------------------------------------------------------
  const metaTitle = String(item?.meta_title || '').trim();
  const metaDesc = String(item?.meta_description || '').trim();
  const focusKw = String(item?.focus_keyword || '').trim().toLowerCase();
  const secondaryKw = String(item?.secondary_keywords || '').trim();
  const canonicalUrl = String(item?.canonical_url || '').trim();
  const ogImg = String(item?.og_image || item?.featured_image || '').trim();

  const metaTitleOk = metaTitle.length >= 25 && metaTitle.length <= 75;
  const metaDescOk = metaDesc.length >= 70 && metaDesc.length <= 180;
  const focusKwPresent = focusKw.length >= 3;
  const kwInTitleOrContent =
    focusKwPresent &&
    (title.toLowerCase().includes(focusKw) ||
      metaTitle.toLowerCase().includes(focusKw) ||
      h1Title.toLowerCase().includes(focusKw) ||
      contentPlain.includes(focusKw));
  const secondaryKwOk = secondaryKw.length >= 3;
  const canonicalOk = canonicalUrl.startsWith('http://') || canonicalUrl.startsWith('https://') || canonicalUrl.startsWith('/');
  const bodyLengthOk = stats.words >= 80;
  const h1Ok = h1Title.length >= 6;
  const imageOk = ogImg.length >= 4;

  const seoChecks: Array<Omit<ScoreCheckItem, 'tab'>> = [
    { label: 'Meta Title (25-75 chars)', passed: metaTitleOk, points: metaTitleOk ? 18 : metaTitle.length > 0 ? 8 : 0, maxPoints: 18, hint: 'SEO tab' },
    { label: 'Meta Description (70-180 chars)', passed: metaDescOk, points: metaDescOk ? 18 : metaDesc.length > 0 ? 8 : 0, maxPoints: 18, hint: 'SEO tab' },
    { label: 'Focus Keyword Set', passed: focusKwPresent, points: focusKwPresent ? 14 : 0, maxPoints: 14, hint: 'SEO tab' },
    { label: 'Focus Keyword in H1 / Title / Body', passed: kwInTitleOrContent, points: kwInTitleOrContent ? 14 : 0, maxPoints: 14, hint: 'Content + SEO tabs' },
    { label: 'Secondary Keywords Added', passed: secondaryKwOk, points: secondaryKwOk ? 10 : 0, maxPoints: 10, hint: 'SEO tab' },
    { label: 'Canonical URL Set', passed: canonicalOk, points: canonicalOk ? 8 : 0, maxPoints: 8, hint: 'SEO tab' },
    { label: 'Clear H1 Heading', passed: h1Ok, points: h1Ok ? 6 : 0, maxPoints: 6, hint: 'Content tab' },
    { label: 'Body Depth (>= 80 words)', passed: bodyLengthOk, points: bodyLengthOk ? 6 : stats.words >= 30 ? 3 : 0, maxPoints: 6, hint: `Currently ${stats.words} words` },
    { label: 'Featured / OG Image Set', passed: imageOk, points: imageOk ? 6 : 0, maxPoints: 6, hint: 'Social / OG tab' },
  ];

  // -------------------------------------------------------------------------
  // 2. AEO SCORE (/100) — Answer Box, Voice, H2 Questions, 5+ FAQs, Tables
  // -------------------------------------------------------------------------
  const aeoAnswer = String(item?.aeo_answer_box || '').trim();
  const aeoWords = aeoAnswer ? aeoAnswer.split(/\s+/).filter(Boolean).length : 0;
  const aeoAnswerIdeal = aeoWords >= 35 && aeoWords <= 70;
  const aeoAnswerPartial = aeoWords >= 15;
  const h2QuestionsOk = Number(item?.aeo_h2_questions) === 1 || item?.aeo_h2_questions === true;
  const faqs = safeJsonParseArray<CmsFaqItem>(item?.aeo_faqs_json).filter(
    (f) => String(f?.q || '').trim().length > 4 && String(f?.a || '').trim().length > 8
  );
  const faqs5Plus = faqs.length >= 5;
  const tableOrListOk = Number(item?.aeo_has_table_or_list) === 1 || item?.aeo_has_table_or_list === true;
  const speakableOk = Number(item?.aeo_speakable) === 1 || item?.aeo_speakable === true;
  const howtoSteps = safeJsonParseArray<CmsHowToStep>(item?.aeo_howto_steps_json).filter(
    (s) => String(s?.name || '').trim().length > 2 && String(s?.text || '').trim().length > 4
  );

  const aeoChecks: Array<Omit<ScoreCheckItem, 'tab'>> = [
    {
      label: 'AEO Answer Box (40-60 words ideal)',
      passed: aeoAnswerIdeal,
      points: aeoAnswerIdeal ? 28 : aeoAnswerPartial ? 16 : 0,
      maxPoints: 28,
      hint: `Currently ${aeoWords} words`,
    },
    {
      label: 'FAQ List (Min 5 Q+A for FAQPage Schema)',
      passed: faqs5Plus,
      points: faqs5Plus ? 30 : Math.min(24, faqs.length * 5),
      maxPoints: 30,
      hint: `${faqs.length}/5 FAQs`,
    },
    {
      label: 'H2 Written as Questions',
      passed: h2QuestionsOk,
      points: h2QuestionsOk ? 16 : 0,
      maxPoints: 16,
      hint: 'AEO tab',
    },
    {
      label: 'Structured Table / List Present',
      passed: tableOrListOk,
      points: tableOrListOk ? 14 : 0,
      maxPoints: 14,
      hint: 'AEO tab',
    },
    {
      label: 'Speakable Voice Paragraph Marked',
      passed: speakableOk,
      points: speakableOk ? 12 : 0,
      maxPoints: 12,
      hint: howtoSteps.length > 0 ? `${howtoSteps.length} HowTo steps attached` : 'AEO tab',
    },
  ];

  // -------------------------------------------------------------------------
  // 3. GEO SCORE (/100) — ChatGPT / Gemini Citation Readiness
  // -------------------------------------------------------------------------
  const geoSummary = String(item?.geo_summary || '').trim();
  const geoDef = String(item?.geo_definition || '').trim();
  const geoFacts = safeJsonParseArray<CmsGeoFact>(item?.geo_facts_json).filter(
    (f) => String(f?.fact || '').trim().length > 6 && /^https?:\/\//i.test(String(f?.sourceUrl || '').trim())
  );
  const geoEntity = String(item?.geo_entity || '').trim();
  const geoQuote = String(item?.geo_quotable_line || '').trim();
  const authorName = String(item?.author_name || '').trim();
  const authorRole = String(item?.author_role || '').trim();
  const authorBio = String(item?.author_bio || '').trim();
  const authorEeatOk = authorName.length >= 2 && authorRole.length >= 2 && authorBio.length >= 12;
  const freshnessOk = Number(item?.show_last_updated ?? 1) === 1;

  const geoChecks: Array<Omit<ScoreCheckItem, 'tab'>> = [
    { label: 'GEO 2-Sentence AI Summary', passed: geoSummary.length >= 30, points: geoSummary.length >= 30 ? 20 : geoSummary.length > 0 ? 8 : 0, maxPoints: 20, hint: 'GEO tab' },
    { label: 'Clear 1-Sentence Definition Box', passed: geoDef.length >= 20, points: geoDef.length >= 20 ? 18 : geoDef.length > 0 ? 8 : 0, maxPoints: 18, hint: 'GEO tab' },
    { label: 'Verified Facts with Source URLs', passed: geoFacts.length >= 1, points: geoFacts.length >= 2 ? 20 : geoFacts.length === 1 ? 16 : 0, maxPoints: 20, hint: `${geoFacts.length} sourced facts` },
    { label: 'Named Entities (Product / Brand)', passed: geoEntity.length >= 4, points: geoEntity.length >= 4 ? 12 : 0, maxPoints: 12, hint: 'GEO tab' },
    { label: 'Quotable 1-Line Citation Statement', passed: geoQuote.length >= 12, points: geoQuote.length >= 12 ? 12 : 0, maxPoints: 12, hint: 'GEO tab' },
    { label: 'Author E-E-A-T (Name, Role & Bio)', passed: authorEeatOk, points: authorEeatOk ? 12 : authorName ? 6 : 0, maxPoints: 12, hint: 'GEO tab' },
    { label: 'Fresh Last Updated Date Shown', passed: freshnessOk, points: freshnessOk ? 6 : 0, maxPoints: 6, hint: 'GEO tab' },
  ];

  seoChecks.forEach((c) => checks.push({ tab: 'seo', ...c }));
  aeoChecks.forEach((c) => checks.push({ tab: 'aeo', ...c }));
  geoChecks.forEach((c) => checks.push({ tab: 'geo', ...c }));

  const seoScore = Math.min(100, seoChecks.reduce((s, c) => s + c.points, 0));
  const aeoScore = Math.min(100, aeoChecks.reduce((s, c) => s + c.points, 0));
  const geoScore = Math.min(100, geoChecks.reduce((s, c) => s + c.points, 0));
  const overallScore = Math.round((seoScore + aeoScore + geoScore) / 3);

  // Social & Settings Tab checks
  const ogTitle = String(item?.og_title || metaTitle || title).trim();
  const ogDesc = String(item?.og_description || metaDesc || item?.hero_subtitle || item?.excerpt || '').trim();
  const socialAvatar = String(item?.social_avatar || '/social-avatar.png').trim();
  const socialReady = ogTitle.length >= 5 && ogDesc.length >= 15 && ogImg.length >= 4 && socialAvatar.length >= 4;

  const langOk = String(item?.content_language || 'en').trim().length >= 2;
  const visOk = ['public', 'logged_in'].includes(String(item?.visibility || 'public'));
  const slugOk = mode === 'page' ? slug.length >= 1 : slug.length >= 2;
  const settingsReady = slugOk && langOk && visOk;

  const contentReady = title.length >= 3 && stats.words >= 15;
  const allTabsFilled = contentReady && seoScore >= 70 && aeoScore >= 70 && geoScore >= 70 && socialReady && settingsReady;

  const blockers: string[] = [];
  if (!contentReady) blockers.push('Content tab needs a clear title and at least 15 words in the body');
  if (seoScore < 70) blockers.push(`SEO score is ${seoScore}/100 (minimum 70 required)`);
  if (aeoScore < 70) blockers.push(`AEO score is ${aeoScore}/100 (minimum 70 required — check 40-60w Answer Box & 5 FAQs)`);
  if (geoScore < 70) blockers.push(`GEO score is ${geoScore}/100 (minimum 70 required — check Summary, Definition, Sourced Facts, Entity & E-E-A-T)`);
  if (!socialReady) blockers.push('Social / OG tab needs OG Title, OG Description, OG Image (1200x630), and Social Avatar');
  if (!settingsReady) blockers.push('Settings tab needs Slug, Language, and Visibility');

  return {
    seoScore,
    aeoScore,
    geoScore,
    overallScore,
    socialReady,
    settingsReady,
    contentReady,
    allTabsFilled,
    readyToPublish: blockers.length === 0,
    blockers,
    checks,
  };
}
