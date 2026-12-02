import Link from 'next/link';
import {
  Table2,
  BotOff,
  FileSpreadsheet,
  HardDrive,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Lock,
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export const metadata = {
  title: 'Stealth Sheet — Zero-Knowledge Encrypted Spreadsheets',
  description:
    'Analyze confidential cap tables, financial budgets, and forecasts with in-browser encrypted spreadsheets immune to cloud telemetry and AI training.',
};

export default function StealthSheetProductPage() {
  const features = [
    {
      id: 'local-formula-execution',
      title: 'In-Browser Cell & Formula Evaluation',
      problem:
        'Mainstream spreadsheet clouds evaluate formulas on remote servers, exposing corporate payroll, cap tables, and revenue margins to server logs.',
      solution:
        'Stealth Sheet computes cells, financial functions, and sorting completely inside local browser memory, sealing entire workbooks with AES-256-GCM before saving.',
      bullets: [
        'Client-side formula engine with zero remote calculation telemetry',
        'Multi-sheet tabs, formatting, and sorting inside local RAM',
        'Server stores only authenticated binary ciphertext blobs',
      ],
      icon: Table2,
      badge: 'Local Formula Engine',
    },
    {
      id: 'financial-ai-immunity',
      title: 'Financial Telemetry & AI Model Immunity',
      problem:
        'Tech giants and workspace AI copilots parse financial models and customer ledgers to infer proprietary market positioning.',
      solution:
        'Stealth Sheet renders without server-side analytics or LLM copilots. Your valuations, runway models, and pricing sheets remain strictly unreadable outside your team.',
      bullets: [
        'Zero external AI scraping or automated workbook indexing',
        'Safe for M&A due diligence data rooms and payroll modeling',
        'Protected by NIST FIPS 203 post-quantum key wrapping',
      ],
      icon: BotOff,
      badge: 'Zero AI Exposure',
    },
    {
      id: 'encrypted-xlsx-csv',
      title: 'Client-Side XLSX & CSV Import/Export',
      problem:
        'Converting Excel or CSV files through online spreadsheet utilities typically sends raw files to third-party ingestion pipelines.',
      solution:
        'Import CSV/XLSX tables cleanly inside your browser sandbox, encrypt rows immediately on device, and export cleanly anytime with zero cloud conversion hops.',
      bullets: [
        'Direct client-side file parsing without unencrypted upload hops',
        'One-click CSV and workbook export straight from RAM',
        'Category filtering and blind-searchable sheet titles',
      ],
      icon: FileSpreadsheet,
      badge: 'Clean Migration',
    },
    {
      id: 'combined-vault-pool',
      title: 'Unified Multi-Workspace Vault Quotas',
      problem:
        'Per-product storage caps restrict large financial archives and force separate SaaS upgrades across departments.',
      solution:
        'Stealth Sheet shares your combined Stealth Vault capacity pool across every workspace, ensuring seamless scaling without redundant subscriptions.',
      bullets: [
        'Single unified storage pool shared across your workspace suite',
        'Multi-region Shamir-sharded vault durability',
        'Granular workspace isolation with role access controls',
      ],
      icon: HardDrive,
      badge: 'Shared Vault Pool',
    },
  ];

  const faqs = [
    {
      q: 'Are Stealth Sheet formulas evaluated on StealthRelay servers?',
      a: 'Never. All cell calculations, formatting, and filtering execute in your local browser RAM. Only the encrypted workbook payload is persisted to your Stealth Vault.',
    },
    {
      q: 'Can I import existing CSV or spreadsheet exports into Stealth Sheet?',
      a: 'Yes. Files are parsed locally inside your browser before being encrypted and stored, so unencrypted rows never touch external servers.',
    },
    {
      q: 'Can multiple team members access shared Stealth Sheet workbooks?',
      a: 'Yes. Workbooks belong to your zero-knowledge workspace enclave, where authorized workspace members with decrypted seed access can open and collaborate safely.',
    },
    {
      q: 'Does Stealth Sheet consume separate storage quota?',
      a: 'No. Every product in StealthRelay shares one unified Stealth Vault storage pool (2 GB Free, 100 GB Starter, 500 GB Pro, 3 TB Enterprise).',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>PRODUCTIVITY // ZERO-KNOWLEDGE SPREADSHEETS</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Sheet
          </h1>

          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Client-encrypted spreadsheets, formulas, and financial models.
          </p>

          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Build budgets, cap tables, and private ledgers locally in your browser without exposing numbers, formulas, or business margins to cloud providers or AI scrapers.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthsheet"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Sheet</span>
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
                  Live Spreadsheet Studio • Zero Server Telemetry
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>AES-256-GCM</span>
                <span>•</span>
                <span>In-RAM Calculation</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_sheet.webp"
              alt="Stealth Sheet interface showing zero-knowledge encrypted spreadsheets workspace"
              title="Stealth Sheet"
              subtitle="Zero-Knowledge Encrypted Spreadsheets & Local Formula Engine"
              badge="E2EE Active"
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
              <span>Financial Model Privacy</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Sheets Expose Data —<br />And How Stealth Sheet Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              Full multi-tab calculation capability isolated entirely from external servers, auditors, and language models.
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
                  <Link href="/stealthsheet" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Sheet</span>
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
              Stealth Sheet FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Straightforward answers on how client-side encryption protects your confidential workbooks.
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
