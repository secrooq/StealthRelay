'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Building2, 
  Scale, 
  Landmark, 
  Newspaper, 
  Calculator, 
  Home, 
  Film, 
  Lightbulb, 
  Coins, 
  AlertTriangle,
  Shield, 
  CheckCircle2, 
  ArrowRight, 
  Lock, 
  Cpu, 
  FileLock2, 
  Layers, 
  ChevronRight,
  TrendingUp,
  FileSignature,
  EyeOff,
  Briefcase
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';

export default function IndustryPage() {
  const [activeTab, setActiveTab] = useState<'primary' | 'secondary'>('primary');

  const primaryIndustries = [
    {
      id: "ma-deals",
      title: "M&A, Private Equity & Investment Banking",
      subtitle: "Confidential deal rooms, encrypted valuation multiples, and leak-proof term sheets.",
      problem: "Public cloud CRMs and commercial virtual data rooms retain master decryption keys and log access patterns. Leaked acquisition targets or preliminary bid prices destroy deal leverage and trigger market front-running.",
      solution: "StealthRelay provides sovereign M&A workspaces with client-side encrypted CRM pipelines, blind-hashed target accounts, and invisible steganographic term sheet watermarks that trace any leak directly to the recipient.",
      bullets: [
        "Client-side encrypted acquisition pipelines and transaction multiples",
        "Blind-indexed company search concealing acquisition targets from cloud admins",
        "Steganographic pixel watermarking embedded into shared financial models",
        "Post-close cryptographic shredding purging negotiation drafts and friction"
      ],
      icon: TrendingUp,
      badge: "Primary Focus • M&A",
      suiteProducts: ["Stealth CRM", "Stealth Vault", "Stealth Sign", "Stealth Vanish"],
      color: "emerald"
    },
    {
      id: "law-justice",
      title: "Law, Justice & Corporate Litigation",
      subtitle: "Unbreakable attorney-client privilege immune to cloud subpoenas and SaaS discovery.",
      problem: "Third-party cloud storage (Microsoft 365, Google Workspace) routinely complies with secretive government subpoenas and discovery orders behind attorneys' backs, forfeiting privileged work product.",
      solution: "Our zero-knowledge architecture derives keys in local machine RAM via Argon2id. Files are mathematically fragmented across 3 clouds with Shamir 2-of-3 SSS. No single entity possesses enough data to comply with a subpoena.",
      bullets: [
        "Unassailable Attorney-Client Privilege mathematically enforced at device edge",
        "NIST FIPS 203 ML-KEM-768 post-quantum contract signing via Stealth Sign",
        "Subpoena-proof GF(2^8) Shamir multi-cloud sharding across sovereign enclaves",
        "Zero server-side search logs or plaintext deposition storage"
      ],
      icon: Scale,
      badge: "Primary Focus • Law",
      suiteProducts: ["Stealth Sign", "Stealth Vault", "Stealth Notes", "Stealth Pass"],
      color: "blue"
    },
    {
      id: "wealth-family-offices",
      title: "Wealth Management & Family Offices",
      subtitle: "Sovereign asset protection, intergenerational vaults, and private deal execution.",
      problem: "High-net-worth families and boutique wealth managers are primary targets for spear-phishing, extortion, and cyber reconnaissance. Standard corporate email leaks passport scans and trust allocations.",
      solution: "StealthRelay isolates family assets inside sealed cryptographic workspaces. Share trust documents via self-destructing Vanish links, conduct audio/video conferences over peer-to-peer WebRTC, and lock banking credentials.",
      bullets: [
        "Multi-generational sovereign vaults with BIP39 seed phrase cold recovery",
        "Metadata-bleached financial statement sharing and passport vaulting",
        "Untraceable peer-to-peer encrypted meeting rooms with zero call recordings",
        "Encrypted credential sharing with granular trustee access permissions"
      ],
      icon: Landmark,
      badge: "Primary Focus • Wealth",
      suiteProducts: ["Stealth Vault", "Stealth Pass", "Stealth Meeting", "Stealth Chat"],
      color: "amber"
    },
    {
      id: "journalism-whistleblowers",
      title: "Investigative Journalism & Whistleblower Protection",
      subtitle: "Absolute source identity masking, dead-drop file intake, and zero-telemetry comms.",
      problem: "Nation-states and corporate adversaries subpoena metadata, inspect SMTP forwarding headers, and analyze IP routing logs to unmask confidential journalistic sources and whistleblowers.",
      solution: "StealthRelay strips all IP and user-agent headers across stateless edge relays. Whistleblowers submit evidence through 1-view auto-burning links with automatic RAM EXIF removal and communicate via burning single-use chat rooms.",
      bullets: [
        "Blind HMAC email aliasing stripping SMTP transit headers and source IPs",
        "Single-use self-destructing dead drops with automatic memory incineration",
        "Ephemeral RAM-only Double-Ratchet chat rooms for sensitive interviews",
        "RAM-based EXIF and GPS geolocation bleaching for submitted photographs"
      ],
      icon: Newspaper,
      badge: "Primary Focus • Journalism",
      suiteProducts: ["Stealth Relay", "Stealth Vanish", "Stealth Vault", "Stealth Chat"],
      color: "purple"
    }
  ];

  const secondaryIndustries = [
    {
      id: "accounting-audit",
      title: "Accounting, Audit & Tax Advisory",
      icon: Calculator,
      tagline: "Sovereign client workpaper exchange & compliance vaults.",
      description: "Protect sensitive corporate tax returns, internal ledger audits, and statutory filings. Ensure compliance with strict data protection mandates without relying on unencrypted email attachments.",
      highlights: ["Zero-knowledge client tax upload portals", "Granular audit trails with cryptographic timestamps", "Automatic expiration of client-submitted financial records"]
    },
    {
      id: "real-estate",
      title: "Real Estate (Off-Market & Pocket Listings)",
      icon: Home,
      tagline: "Confidential property dossiers & masked buyer identities.",
      description: "High-value off-market estates and commercial parcels require total discretion. Share sealed architectural drawings and negotiate offers without public registry leaks or competitor poaching.",
      highlights: ["Forensic watermarked property brochures", "Masked buyer email aliases for preliminary inquiries", "Encrypted earnest deposit documentation rooms"]
    },
    {
      id: "entertainment",
      title: "Film, Music & Entertainment",
      icon: Film,
      tagline: "Script leak prevention & unreleased audio master protection.",
      description: "Prevent pre-release leaks of Hollywood screenplays, production call sheets, and unreleased studio masters. Embed imperceptible forensic watermarks to identify the exact recipient of leaked material.",
      highlights: ["Steganographic pixel watermarking on script PDFs", "Expiring audio sample links with strict download limits", "Talent NDA execution via post-quantum digital signature"]
    },
    {
      id: "stealth-tech",
      title: "Stealth Startups & Tech IP / Patents",
      icon: Lightbulb,
      tagline: "Zero AI training on proprietary code & patent claims.",
      description: "Commercial cloud hosts routinely feed user documents into generative AI training corpora. StealthRelay ensures your proprietary algorithms, hardware schematics, and patent claims remain mathematically unreadable.",
      highlights: ["Zero machine learning training on workspace contents", "Sharded cloud storage for trade secret archives", "Cryptographic proof of patent conception dates"]
    },
    {
      id: "crypto-treasury",
      title: "Crypto, OTC Desks & Sovereign Treasury",
      icon: Coins,
      tagline: "Cold storage seed backup & OTC block trade rooms.",
      description: "Execute multi-million dollar OTC block trades and manage corporate treasury rebalancing away from compromised corporate messaging apps. Secure multi-sig backup shares across independent enclaves.",
      highlights: ["Encrypted bilateral OTC negotiation channels", "Multi-share Shamir threshold recovery for seed phrases", "Immediate atomic message wipe upon trade conclusion"]
    },
    {
      id: "board-crisis",
      title: "Board of Directors & Crisis PR",
      icon: AlertTriangle,
      tagline: "Out-of-band leadership communications & crisis defense.",
      description: "When corporate networks are compromised by ransomware or internal whistleblowers, executive leadership needs an untraceable, out-of-band communication channel to coordinate legal and public response.",
      highlights: ["Out-of-band board resolution distribution", "Un-hackable executive meeting rooms with zero logs", "Encrypted crisis PR holding statement preparation"]
    }
  ];

  const faqs = [
    {
      q: "Does StealthRelay preserve Attorney-Client Privilege under legal discovery?",
      a: "Yes. In standard cloud architectures, storing documents on third-party servers with vendor-held keys can be argued to waive privilege under third-party disclosure doctrines. Because StealthRelay executes zero-knowledge client-side encryption (AES-256-GCM) where only the law firm holds the decryption keys, documents remain in the sole possession and custody of counsel."
    },
    {
      q: "How does StealthRelay prevent insider trading and market front-running in M&A?",
      a: "When target names and valuation multiples are entered into traditional CRMs, internal DBAs or cloud analytics scrapers can detect acquisition patterns. StealthRelay encrypts pipeline stages in browser RAM and uses homomorphic blind-hashed indexes for account names, ensuring no server or observer can identify acquisition targets."
    },
    {
      q: "Can high-net-worth Family Offices manage multi-generational permissions without cloud exposure?",
      a: "Yes. Family offices can create distinct, isolated sovereign workspaces for each family branch, trust entity, or portfolio company. Permissions are granted via public-key cryptography, and offline 24-word BIP39 emergency recovery kits guarantee permanent access without cloud vendor lock-in."
    },
    {
      q: "Can whistleblowers communicate with journalists without revealing IP or device fingerprints?",
      a: "Yes. Whistleblowers can access StealthRelay without creating an account or downloading an application. All incoming connections have HTTP headers, user-agents, and client IP addresses stripped at the edge. Secret links incinerate upon viewing, preventing retrospective forensic correlation."
    },
    {
      q: "What regulatory and compliance standards does StealthRelay satisfy?",
      a: "StealthRelay is architected to comply with GDPR Articles 25 (Data Protection by Design) & 32 (Security of Processing), EU Sovereign Enclave mandates, NIST FIPS 203 (Post-Quantum Cryptography), and strict bar association ethics standards regarding electronic confidentiality."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION (x.ai style) */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>SOVEREIGN INDUSTRY SILOS // ZERO-KNOWLEDGE CRYPTOGRAPHIC ISOLATION</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Defend High-Stakes Operations
          </h1>

          {/* Strict One-Liner */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto">
            Purpose-built cryptographic workspaces for M&A, Law, Wealth, and Journalism.
          </p>

          {/* Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Standard enterprise SaaS treats sensitive corporate data as an AI training pool and surveillance pipeline. StealthRelay provides mathematically sealed enclaves engineered specifically for industries where data leaks mean criminal liability, destroyed valuations, or compromised sources.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="#primary-focus"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Explore Industry Workspaces</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact?plan=elite-org"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-800 border border-[#E5E7EB] font-bold text-sm transition shadow-2xs cursor-pointer"
            >
              <span>Deploy Enterprise Silo</span>
            </Link>
          </div>

          {/* Large Framed Showcase Card */}
          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-6 sm:p-8 shadow-sm max-w-5xl mx-auto text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-6 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Sovereign Enclave Matrix • Industry Workspaces Active
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-500">
                <span>Zero Outside AI</span>
                <span>•</span>
                <span>Zero Telemetry</span>
                <span>•</span>
                <span>NIST FIPS 203</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>M&A Deals</span>
                </div>
                <p className="text-[11px] text-slate-500">Blind valuation pipelines &amp; leak-proof term sheets.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Scale className="w-4 h-4 text-blue-600" />
                  <span>Law &amp; Justice</span>
                </div>
                <p className="text-[11px] text-slate-500">Subpoena-proof attorney-client privilege defense.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Landmark className="w-4 h-4 text-amber-600" />
                  <span>Wealth &amp; Trusts</span>
                </div>
                <p className="text-[11px] text-slate-500">Family office sovereign asset &amp; passport vaults.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Newspaper className="w-4 h-4 text-purple-600" />
                  <span>Journalism</span>
                </div>
                <p className="text-[11px] text-slate-500">Untraceable whistleblower dead drops &amp; masks.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PRIMARY FOCUS: 4 DEEP DIVES */}
      <section id="primary-focus" className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold uppercase tracking-wider mb-3 shadow-2xs">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Primary Industry Verticals</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Engineered for Zero Failure Tolerance
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed">
              Where standard cloud software introduces existential discovery risk, StealthRelay enforces mathematical immunity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {primaryIndustries.map((ind, idx) => {
              const Icon = ind.icon;
              return (
                <div 
                  key={ind.id}
                  className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-7 sm:p-8 flex flex-col justify-between hover:border-[#111111] transition duration-200 shadow-2xs group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center shadow-xs">
                        <Icon className="w-6 h-6 text-emerald-400" />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-700 bg-white px-3 py-1 rounded-full border border-[#E5E2D9]">
                        {ind.badge}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-xl sm:text-2xl text-[#111111] mb-2">
                      {ind.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mb-5 font-medium leading-relaxed">
                      {ind.subtitle}
                    </p>

                    {/* Problem / Sovereign Fix Box */}
                    <div className="space-y-3 mb-6">
                      <div className="p-3.5 bg-rose-50/70 border border-rose-200/60 rounded-xl text-xs sm:text-sm text-rose-900 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-rose-700 mb-1">
                          The Industry Risk:
                        </span>
                        {ind.problem}
                      </div>
                      <div className="p-3.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-emerald-700 mb-1">
                          The Sovereign Enclave Fix:
                        </span>
                        {ind.solution}
                      </div>
                    </div>

                    {/* Bullet Points */}
                    <ul className="space-y-2.5 mb-6">
                      {ind.bullets.map((b, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Suite Products Activated */}
                    <div className="pt-4 border-t border-[#E8E5DC] mb-4">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Activated Suite Modules
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ind.suiteProducts.map(p => (
                          <span key={p} className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E2D9] text-[11px] font-bold text-neutral-800">
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E8E5DC] flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-500 font-medium">Vertical 0{idx + 1}</span>
                    <Link
                      href="/pricing"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                    >
                      <span>Deploy Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. SECONDARY FOCUS: 6 SPECIALIZED SECTORS */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 bg-neutral-100 px-3 py-1 rounded-full border border-neutral-200">
              Specialized Industry Solutions
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight mt-3">
              Secondary Focus &amp; Critical Niches
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-2 leading-relaxed">
              Tailored cryptographic protocols for tax, real estate, IP, entertainment, and crisis management.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {secondaryIndustries.map((sec, idx) => {
              const Icon = sec.icon;
              return (
                <div 
                  key={sec.id}
                  className="p-6 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] hover:border-black transition duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center mb-4 shadow-2xs">
                      <Icon className="w-5 h-5 text-emerald-400" />
                    </div>
                    <h3 className="text-lg font-bold text-[#111111] mb-1">
                      {sec.title}
                    </h3>
                    <p className="text-xs font-mono text-emerald-700 font-semibold mb-3">
                      {sec.tagline}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed mb-4">
                      {sec.description}
                    </p>
                    <ul className="space-y-2 mb-6">
                      {sec.highlights.map((h, hIdx) => (
                        <li key={hIdx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#E8E5DC] flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-400">Sector 0{idx + 1}</span>
                    <Link
                      href="/contact?plan=elite-org"
                      className="text-xs font-bold text-[#111111] hover:underline flex items-center gap-1"
                    >
                      <span>Inquire</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. INDUSTRY-SPECIFIC FAQS */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Industry Confidentiality FAQs
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              Answers to institutional questions regarding discovery, privilege preservation, and regulatory compliance.
            </p>
          </div>

          <div className="space-y-5">
            {faqs.map((faq, idx) => (
              <div 
                key={idx}
                className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl p-7 sm:p-8 shadow-2xs hover:border-[#111111] transition duration-200"
              >
                <h3 className="font-bold text-lg sm:text-xl text-[#111111] mb-2.5 leading-snug">
                  {faq.q}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. SOVEREIGN NEWSLETTER & SECURITY BULLETINS (x.ai style) */}
      <SovereignNewsletterBanner
        category="INSTITUTIONAL DEFENSE // ZERO COMPLIANCE LEAKS"
        title="Subscribe to Industry Security Bulletins"
        description="Receive legal discovery updates, M&A risk advisories, and post-quantum compliance briefs. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: "/pricing", label: "View Industry Pricing" }}
      />
    </div>
  );
}
