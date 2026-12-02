import Link from 'next/link';
import {
  FileText,
  ShieldCheck,
  BotOff,
  GitBranch,
  HardDrive,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Lock,
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export const metadata = {
  title: 'Stealth Writer — End-to-End Encrypted Collaborative Documents',
  description:
    'Draft legal agreements, executive memos, and technical specs with client-side AES-256-GCM encryption, zero AI training, and shared Stealth Vault storage.',
};

export default function StealthWriterProductPage() {
  const features = [
    {
      id: 'client-sealed-docs',
      title: 'Client-Side AES-256-GCM Document Sealing',
      problem:
        'Conventional cloud suites (Google Docs, Notion, Word 365) store every paragraph in readable plaintext on corporate servers where staff or subpoenas can inspect drafts.',
      solution:
        'Stealth Writer encrypts your document content, titles, and revision snapshots inside your browser RAM before syncing ciphertext envelopes to your multi-region encrypted storage pool.',
      bullets: [
        'Full rich-text editor sealed locally via W3C WebCrypto AES-256-GCM',
        'Blind-hashed search and folder organization without exposing titles',
        'Zero server-side plaintext snapshots or indexing caches',
      ],
      icon: FileText,
      badge: 'E2EE Rich Docs',
    },
    {
      id: 'zero-ai-ingestion',
      title: 'Zero AI Training & Keystroke Telemetry Immunity',
      problem:
        'Modern cloud editors quietly harvest drafts, grammar rewrites, and typing cadences to train proprietary generative language models.',
      solution:
        'Stealth Writer runs 100% locally in an air-gapped editing surface. No keystroke telemetry, no cloud spellcheck sniffing, and no AI scraper pipelines ever touch your prose.',
      bullets: [
        'Mathematically unreadable to AI crawlers and foundation models',
        'Zero behavioral analytics or keystroke timing collectors',
        'Protected IP drafts, M&A term sheets, and board minutes',
      ],
      icon: BotOff,
      badge: 'Zero AI Training',
    },
    {
      id: 'cryptographic-collab',
      title: 'Zero-Knowledge Revision History & Sharing',
      problem:
        'Collaborating via shared links typically grants hosting platforms full visibility into every comment, redline, and historical version.',
      solution:
        'Version deltas and collaborator comments are encrypted with your workspace session key (wrapped with NIST FIPS 203 ML-KEM-768) so teammates collaborate without server exposure.',
      bullets: [
        'Encrypted revision timeline with instant version rollback',
        'Controlled workspace and link sharing without third-party leaks',
        'Cross-device sync tied directly to your master seed',
      ],
      icon: GitBranch,
      badge: 'Verified Revisions',
    },
    {
      id: 'unified-vault-storage',
      title: 'Backed by Your Unified Stealth Vault Pool',
      problem:
        'Separate document, storage, and email SaaS tools impose fragmented per-app storage limits and multiple recurring invoices.',
      solution:
        'Every document, embedded media asset, and export draws seamlessly from your single combined Stealth Vault quota across your workspace.',
      bullets: [
        'Unified pool across all StealthRelay sovereign applications',
        'Exif-cleaned attachments encrypted alongside your document text',
        'Predictable workspace plans (2 GB Free up to 3 TB Enterprise)',
      ],
      icon: HardDrive,
      badge: 'Unified Vault',
    },
  ];

  const faqs = [
    {
      q: 'Can StealthRelay or any AI system read what I write in Stealth Writer?',
      a: 'No. Every document is encrypted in your browser before reaching our infrastructure. We receive only authenticated AES-256-GCM ciphertext and Post-Quantum wrapped keys.',
    },
    {
      q: 'How is Stealth Writer different from Stealth Notes?',
      a: 'Stealth Notes is optimized for fast markdown memos and volatile scratchpads, whereas Stealth Writer provides a structured multi-version document studio for long-form specs, contracts, and collaborative workspace reports.',
    },
    {
      q: 'Where are Stealth Writer documents stored?',
      a: 'Encrypted document payloads and attachments are stored in your combined Stealth Vault multi-region encrypted storage pool, protected by GF(2^8) Shamir secret sharing.',
    },
    {
      q: 'Can I import or export documents cleanly?',
      a: 'Yes. You can create, organize into encrypted categories, upload existing documents, and export cleanly without platform lock-in.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>PRODUCTIVITY // E2EE COLLABORATIVE DOCUMENTS</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Writer
          </h1>

          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Encrypted collaborative documents backed by your unified Stealth Vault.
          </p>

          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Draft confidential strategies, legal agreements, and executive reports with full team collaboration. Every word and version history stays sealed on your device before sync.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthwriter"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Writer</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-800 border border-[#E5E7EB] font-bold text-sm transition shadow-2xs cursor-pointer"
            >
              <span>View Pricing &amp; Plans</span>
            </Link>
          </div>

          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-4 sm:p-7 shadow-sm max-w-5xl mx-auto text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Live Document Studio • Client-Side E2EE Enclave
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>AES-256-GCM</span>
                <span>•</span>
                <span>GF(2^8) SSS Sync</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_writer_v3.webp"
              alt="Stealth Writer interface showing full-screen zero-knowledge collaborative document editor"
              title="Stealth Writer"
              subtitle="End-to-End Encrypted Collaborative Document Studio"
              badge="E2EE Active"
              gallery={[
                {
                  src: '/screenshots/stealth_writer_v3.webp',
                  alt: 'Stealth Writer full-screen encrypted collaborative document editor',
                  label: 'Document Editor',
                },
                {
                  src: '/screenshots/stealth_writer_hub_v3.webp',
                  alt: 'Stealth Writer encrypted document hub and folder management',
                  label: 'Document Hub',
                },
              ]}
              isHeroShowcase={true}
              priority
            />
          </div>
        </div>
      </section>

      {/* 2. PROBLEM & SOLUTION FEATURES */}
      <section className="py-20 sm:py-28 bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] text-slate-700 font-mono text-xs font-bold uppercase tracking-wider mb-4 border border-[#E8E5DC]">
              <Lock className="w-3.5 h-3.5 text-slate-700" />
              <span>Document Sovereignty</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Docs Leak IP —<br />And How Stealth Writer Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              Full word processing power with zero cloud visibility, zero AI ingestion, and unified vault persistence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            {features.map((feature, idx) => (
              <div
                key={feature.id}
                className="bg-white border border-[#E8E5DC] rounded-3xl p-7 sm:p-9 shadow-xs hover:border-[#111111] transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] flex items-center justify-center text-[#111111]">
                      <feature.icon className="w-6 h-6" />
                    </div>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-3 py-1 bg-[#FAF8F5] border border-[#E8E5DC] rounded-full text-slate-700">
                      {feature.badge}
                    </span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-[#111111] mb-4">
                    {feature.title}
                  </h3>

                  <div className="mb-4 p-4 rounded-xl bg-rose-50/70 border border-rose-100/80 text-rose-950 text-xs sm:text-[13px] leading-relaxed">
                    <span className="font-bold uppercase tracking-wider text-[10px] block text-rose-700 mb-1">
                      The Problem:
                    </span>
                    {feature.problem}
                  </div>

                  <div className="mb-6 p-4 rounded-xl bg-emerald-50/60 border border-emerald-100/80 text-emerald-950 text-xs sm:text-[13px] leading-relaxed">
                    <span className="font-bold uppercase tracking-wider text-[10px] block text-emerald-700 mb-1">
                      The Sovereign Fix:
                    </span>
                    {feature.solution}
                  </div>

                  <ul className="space-y-2.5 mb-8">
                    {feature.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-normal">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#F0EEE6] flex items-center justify-between text-xs text-slate-500 font-mono">
                  <span>Feature 0{idx + 1}</span>
                  <Link href="/stealthwriter" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Writer</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. PRODUCT FAQS */}
      <section className="py-20 sm:py-28 bg-[#FAF8F5] border-t border-[#E8E5DC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] mb-4">
              Stealth Writer FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Common questions on how Stealth Writer protects collaborative documents with zero-knowledge cryptography.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="bg-white border border-[#E8E5DC] rounded-2xl p-7 sm:p-8 shadow-2xs hover:border-[#111111] transition-colors"
              >
                <h3 className="text-lg sm:text-xl font-bold text-[#111111] mb-2.5 leading-snug">
                  {faq.q}
                </h3>
                <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-normal">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. NEWSLETTER */}
      <SovereignNewsletterBanner
        category="POST-QUANTUM INTEL // ZERO TRACKING"
        title="Subscribe to Security Bulletins"
        description="Receive zero-day vulnerability disclosures, post-quantum cryptography advisories, and sovereign workspace updates. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: '/pricing', label: 'Explore Pricing & Plans' }}
      />
    </div>
  );
}
