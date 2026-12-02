'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  Briefcase, 
  ShieldCheck, 
  TrendingUp, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Building,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthCRMProductPage() {
  const features = [
    {
      id: "encrypted-pipeline",
      title: "Encrypted Deal Values & Negotiation Stages",
      problem: "Commercial CRMs (Salesforce, HubSpot, Pipedrive) expose confidential M&A acquisitions, valuation multiples, and deal stages to cloud employees and analytics scrapers.",
      solution: "Stealth CRM encrypts all pipeline stages, monetary amounts, and transaction terms locally in your browser RAM before saving. Cloud databases store only encrypted ciphertext.",
      bullets: [
        "Client-side encrypted M&A deal pipelines and contract values",
        "Zero-knowledge storage of sensitive negotiation terms",
        "Complete immunity from competitor intelligence harvesting"
      ],
      icon: TrendingUp,
      badge: "Encrypted Pipeline"
    },
    {
      id: "blind-account-search",
      title: "Blind-Hashed Account & Prospect Indexing",
      problem: "Searching for acquisition targets or client names inside cloud CRM platforms reveals target lists to internal admins and potential market front-runners.",
      solution: "Company names, account domains, and partner identifiers are blind-indexed using homomorphic HMAC hashes. Searches run without the server learning who is in your pipeline.",
      bullets: [
        "Zero-knowledge blind cryptographic company search",
        "Prevents market front-running during sensitive M&A research",
        "Conceals corporate entity names from server databases"
      ],
      icon: EyeOff,
      badge: "Blind-Hashed Search"
    },
    {
      id: "forensic-watermarking",
      title: "Steganographic Term Sheet Watermarking",
      problem: "Confidential pitch decks, term sheets, and financial audits leak through screenshots and PDFs shared with prospective buyers or investors.",
      solution: "Exported term sheets and contracts embed invisible, mathematically encoded forensic watermarks linking any leaked document directly to the recipient session.",
      bullets: [
        "Imperceptible cryptographic pixel and vector watermarks",
        "Resilient against re-compression, screenshot cropping, and printing",
        "Verifiable forensic proof of origin for leak investigations"
      ],
      icon: Lock,
      badge: "Leak Forensics"
    },
    {
      id: "deal-incinerator",
      title: "Post-Close Deal Purge & Key Incinerator",
      problem: "Abandoned transactions or closed deals leave permanent digital trails of rejected offers and negotiation friction that can be used in litigation.",
      solution: "When a deal closes or negotiations terminate, an armored cryptographic killswitch destroys the deal's key envelope, turning all notes and files into unrecoverable noise.",
      bullets: [
        "1-click complete deal cryptographic shredding",
        "Purges negotiation history, term sheets, and internal memos",
        "Eliminates retrospective discovery and subpoena exposure"
      ],
      icon: Briefcase,
      badge: "Deal Shredding"
    }
  ];

  const faqs = [
    {
      q: "Can executive teams and legal advisors collaborate on confidential deals?",
      a: "Yes. Stealth CRM allows multi-user collaboration using group public keys. Authorized team members can view, update, and manage deals with real-time end-to-end encryption."
    },
    {
      q: "Are contract valuations, deal sizes, and terms visible to your servers?",
      a: "Never. All financial figures, contract values, and negotiation notes are encrypted on your local machine using AES-256-GCM. We hold zero master keys to inspect your deals."
    },
    {
      q: "Does Stealth CRM send telemetry or analytics about my sales velocity?",
      a: "No. We collect zero product analytics, telemetry, or behavioral tracking. Your business metrics, deal velocity, and pipeline size remain strictly private to your team."
    },
    {
      q: "Can I import our existing pipeline from Salesforce, HubSpot, or CSV?",
      a: "Yes. You can import standard CSV pipelines. Your browser encrypts every record in memory before uploading, ensuring zero plaintext deal data ever reaches our storage."
    },
    {
      q: "What happens when an M&A deal or strategic partnership concludes?",
      a: "You can archive the deal into your post-quantum Stealth Vault for permanent encrypted archival, or use the deal incinerator to shred all negotiation drafts permanently."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>BUSINESS // ZERO-LEAK M&amp;A DEAL PIPELINE</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth CRM
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Confidential deal pipeline that keeps negotiations private.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a top-secret deal notebook for business leaders. You can track big contracts, mergers, and sales without business spies or cloud software spying on how much money is involved.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthcrm"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth CRM</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-800 border border-[#E5E7EB] font-bold text-sm transition shadow-2xs cursor-pointer"
            >
              <span>View Pricing &amp; Plans</span>
            </Link>
          </div>

          {/* Large Framed Product Showcase */}
          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-4 sm:p-7 shadow-sm max-w-5xl mx-auto text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Live Deal Pipeline • Client-Side Encrypted Pipeline
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>Blind Indexing Active</span>
                <span>•</span>
                <span>Zero Server Telemetry</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_crm.webp"
              alt="Stealth CRM application interface showing confidential M&A deal pipeline"
              title="Stealth CRM"
              subtitle="Live Deal Pipeline • Client-Side Encrypted Pipeline & Blind Indexing"
              badge="Blind Indexing Active"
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
              <Briefcase className="w-3.5 h-3.5 text-slate-700" />
              <span>Deal Privacy Protection</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Corporate CRMs Fail —<br />And How Stealth CRM Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated cloud CRM leaks, telemetry profiling of revenue pipelines, and unencrypted contract terms.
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

                  {/* Problem Callout */}
                  <div className="mb-4 p-4 rounded-xl bg-rose-50/70 border border-rose-100/80 text-rose-950 text-xs sm:text-[13px] leading-relaxed">
                    <span className="font-bold uppercase tracking-wider text-[10px] block text-rose-700 mb-1">
                      The Problem:
                    </span>
                    {feature.problem}
                  </div>

                  {/* Solution Callout */}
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
                  <Link href="/stealthcrm" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open CRM</span>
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
              Stealth CRM FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how confidential deal pipelines keep your negotiations private.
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

      {/* 4. SOVEREIGN NEWSLETTER & SECURITY BULLETINS (x.ai style) */}
      <SovereignNewsletterBanner
        category="POST-QUANTUM INTEL // ZERO TRACKING"
        title="Subscribe to Security Bulletins"
        description="Receive zero-day vulnerability disclosures, post-quantum cryptography advisories, and sovereign workspace updates. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: "/pricing", label: "Explore Pricing & Plans" }}
      />
    </div>
  );
}
