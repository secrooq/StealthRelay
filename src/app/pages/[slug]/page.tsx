import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck, Sparkles, CheckCircle2, Clock, UserCheck, ExternalLink } from 'lucide-react';
import { getDb } from '@/lib/db';
import { ensureCmsSchema, seedCmsDefaults, type CmsPageRow } from '@/lib/cmsDb';
import { safeJsonParseArray } from '@/lib/cmsScoring';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const db = getDb();
    await ensureCmsSchema(db);
    await seedCmsDefaults(db);
    const page = (await db
      .prepare(`SELECT * FROM cms_pages WHERE slug = ? AND status = 'published' LIMIT 1`)
      .bind(slug)
      .first()) as CmsPageRow | null;
    if (!page) return { title: 'Page Not Found | StealthRelay' };
    return {
      title: page.meta_title || page.h1_title || page.title,
      description: page.meta_description || page.hero_subtitle || page.excerpt,
      keywords: [page.focus_keyword, page.secondary_keywords]
        .filter(Boolean)
        .join(',')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      alternates: page.canonical_url ? { canonical: page.canonical_url } : undefined,
      robots: Number(page.noindex) === 1 ? { index: false, follow: false } : undefined,
      openGraph: {
        title: page.og_title || page.meta_title || page.title,
        description: page.og_description || page.meta_description || page.hero_subtitle,
        images: page.og_image ? [{ url: page.og_image }] : undefined,
      },
      twitter: {
        card: page.twitter_card === 'summary' ? 'summary' : 'summary_large_image',
        title: page.og_title || page.meta_title || page.title,
        description: page.og_description || page.meta_description || page.hero_subtitle,
        images: page.og_image ? [page.og_image] : undefined,
      },
    };
  } catch {
    return { title: 'StealthRelay Page' };
  }
}

export default async function CmsDynamicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const sp = (await searchParams) || {};
  const isPreview = sp.preview === '1';

  const db = getDb();
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);

  const query = isPreview
    ? `SELECT * FROM cms_pages WHERE slug = ? LIMIT 1`
    : `SELECT * FROM cms_pages WHERE slug = ? AND status = 'published' LIMIT 1`;

  const page = (await db.prepare(query).bind(slug).first()) as CmsPageRow | null;

  if (!page) {
    notFound();
  }

  const isExpired =
    Boolean(page.expires_at) &&
    !isNaN(Date.parse(page.expires_at!)) &&
    new Date(page.expires_at!).getTime() < Date.now();
  if (isExpired && !isPreview) {
    notFound();
  }

  const faqs = safeJsonParseArray<{ q: string; a: string }>(page.aeo_faqs_json).filter((f) => f.q && f.a);
  const howtoSteps = safeJsonParseArray<{ name: string; text: string }>(page.aeo_howto_steps_json).filter((s) => s.name && s.text);
  const geoFacts = safeJsonParseArray<{ fact: string; sourceUrl: string }>(page.geo_facts_json).filter((f) => f.fact);
  const categories = safeJsonParseArray<string>(page.categories);
  const tags = safeJsonParseArray<string>(page.tags);

  const paragraphs = String(page.content || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const structuredSchemas: any[] = [];
  if (faqs.length > 0) {
    structuredSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }
  if (howtoSteps.length > 0) {
    structuredSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: page.h1_title || page.title,
      step: howtoSteps.map((st, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: st.name,
        text: st.text,
      })),
    });
  }
  if (Number(page.aeo_speakable ?? 1) === 1 && page.aeo_answer_box) {
    structuredSchemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.h1_title || page.title,
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['[data-speakable="true"]'],
      },
    });
  }

  return (
    <div lang={page.content_language || 'en'} className="min-h-screen bg-[#FCFCFA] text-[#111111] py-14 px-6">
      {structuredSchemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <article className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-500 hover:text-black transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <header className="space-y-3 border-b border-neutral-200 pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-mono font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isPreview ? `Preview (${page.status.toUpperCase()})` : 'Verified CMS Publication'}</span>
            </div>
            {categories.map((c) => (
              <span key={c} className="px-2.5 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono text-neutral-700">
                {c}
              </span>
            ))}
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#111111]">
            {page.h1_title || page.title}
          </h1>

          {page.hero_subtitle && (
            <p className="text-base text-neutral-600 leading-relaxed">{page.hero_subtitle}</p>
          )}

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-neutral-500 pt-1">
            {page.author_name && (
              <span className="inline-flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  {page.author_name}
                  {page.author_role ? ` (${page.author_role})` : ''}
                </span>
              </span>
            )}
            {Number(page.show_last_updated ?? 1) === 1 && page.updated_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Last updated: {String(page.updated_at).slice(0, 10)}</span>
              </span>
            )}
          </div>
        </header>

        {/* AEO Direct Answer Box */}
        {page.aeo_answer_box && (
          <div
            data-speakable="true"
            className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-1.5"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-800 font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Quick Answer
            </div>
            <p className="text-sm text-[#111111] font-medium leading-relaxed">{page.aeo_answer_box}</p>
          </div>
        )}

        {page.og_image && page.og_image.startsWith('/') && (
          <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-xs">
            <img src={page.og_image} alt={page.h1_title || page.title} className="w-full max-h-80 object-cover" />
          </div>
        )}

        <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 space-y-4 shadow-2xs">
          {paragraphs.length === 0 ? (
            <p className="text-sm text-neutral-500">No page content authored yet.</p>
          ) : (
            paragraphs.map((para, idx) => (
              <p key={idx} className="text-sm sm:text-base text-neutral-700 leading-relaxed whitespace-pre-line">
                {para}
              </p>
            ))
          )}
        </div>

        {/* GEO Definition, Sourced Facts & Author E-E-A-T */}
        {(page.geo_definition || geoFacts.length > 0 || page.geo_quotable_line) && (
          <section className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            {page.geo_definition && (
              <div className="space-y-1">
                <div className="text-[10px] font-mono uppercase text-neutral-500 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Key Definition
                </div>
                <p className="text-sm font-semibold text-[#111111]">{page.geo_definition}</p>
              </div>
            )}
            {page.geo_quotable_line && (
              <blockquote className="border-l-2 border-black pl-3 text-sm italic text-neutral-700">
                &ldquo;{page.geo_quotable_line}&rdquo;
              </blockquote>
            )}
            {geoFacts.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-neutral-100">
                <div className="text-[10px] font-mono uppercase text-neutral-500 font-bold">Verified Sources</div>
                {geoFacts.map((gf, i) => (
                  <div key={i} className="text-xs text-neutral-700">
                    {gf.fact}{' '}
                    {gf.sourceUrl && (
                      <a href={gf.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-mono text-emerald-700 hover:underline">
                        [Source <ExternalLink className="w-2.5 h-2.5" />]
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* HowTo Steps */}
        {howtoSteps.length > 0 && (
          <section className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
            <h2 className="text-base font-bold text-[#111111]">How-To Steps</h2>
            <ol className="space-y-2 list-decimal list-inside text-sm text-neutral-700">
              {howtoSteps.map((st, idx) => (
                <li key={idx}>
                  <span className="font-bold text-[#111111]">{st.name}:</span> {st.text}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* FAQ Section */}
        {faqs.length > 0 && (
          <section className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-[#111111]">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {faqs.map((faq, idx) => (
                <div key={idx} className="border-b border-neutral-100 last:border-0 pb-3 last:pb-0">
                  <h3 className="text-sm font-bold text-[#111111]">{faq.q}</h3>
                  <p className="text-xs sm:text-sm text-neutral-600 mt-1 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-mono text-neutral-500">
                #{t}
              </span>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
