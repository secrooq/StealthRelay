'use client';

import React from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Lock,
  FileSignature,
  FileText,
  CheckCircle2,
  ArrowRight,
  Layers,
  Server,
  EyeOff,
  Key,
  ShieldCheck,
  Video,
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';

export default function SolutionsPage() {
  const solutionPillars = [
    {
      id: 'vdr-dealrooms',
      title: 'M&A Virtual Deal Rooms & Diligence Silos',
      subtitle:
        'Zero-knowledge M&A data rooms with forensic watermarks, financial modeling, and post-close deal incineration.',
      problem:
        'Traditional Virtual Data Rooms cost thousands per gigabyte and hold server-side master keys, while commercial spreadsheets and CRMs silently train AI models on confidential multiples, bidder lists, and unredacted term sheets.',
      solution:
        'StealthRelay unifies encrypted storage, financial modeling, deal pipelines, and contract execution under one client-held master seed. Files are AES-256-GCM sealed on your device before sync, models compute inside browser RAM, and deals burn cleanly post-close.',
      bullets: [
        'Client-side AES-256-GCM deal rooms pooled across combined Vault capacity (up to 3 TB)',
        'Local RAM financial modeling in Stealth Sheet with zero server telemetry',
        'Steganographic forensic watermarking to trace leaked bidder PDFs',
        '1-click ephemeral sharing and cryptographic key incineration when diligence ends',
      ],
      icon: Briefcase,
      badge: 'Deal Silos',
      products: ['Stealth Vault', 'Stealth Sheet', 'Stealth CRM', 'Stealth Sign', 'Stealth Vanish'],
    },
    {
      id: 'zero-ai-productivity',
      title: 'Zero-AI Legal & Executive Document Studio',
      subtitle:
        'Draft contracts, cap tables, board memos, and architecture diagrams without cloud Copilot scanning.',
      problem:
        'Mainstream office suites continuously index your legal briefs, M&A memos, spreadsheets, and whiteboards in cloud plaintext to power Copilot suggestions and synthetic AI training pipelines.',
      solution:
        'Stealth Writer, Stealth Sheet, Stealth Notes, Stealth Canvas, and Stealth Tasks execute completely inside browser RAM. Every revision snapshot, formula, Kanban card, and whiteboard diagram is encrypted locally before synchronization.',
      bullets: [
        'Full rich-text contracts and redlines in Stealth Writer immune to cloud AI',
        '44+ built-in architecture, diligence, and roadmap templates inside Stealth Canvas',
        'Blind-hashed project checklists and milestones in Stealth Tasks & Notes',
        'Zero server-side document thumbnails, OCR pipelines, or keystroke logging',
      ],
      icon: FileText,
      badge: 'Zero-AI Office',
      products: ['Stealth Writer', 'Stealth Sheet', 'Stealth Notes', 'Stealth Canvas', 'Stealth Tasks'],
    },
    {
      id: 'executive-communications',
      title: 'Executive Defense & Out-of-Band Comms',
      subtitle:
        'Isolated identity aliases, peer-to-peer video calls, and ephemeral rooms when corporate channels cannot be trusted.',
      problem:
        'Conventional email, Slack workspaces, and cloud video conferencing store readable chat history, attendee graphs, and cloud recordings on third-party infrastructure vulnerable to subpoenas and account takeovers.',
      solution:
        'Establish an out-of-band communication enclave across Stealth Relay, Stealth Pass, Stealth Meeting, and Stealth Chat. Mask inbound identities, share credentials via 1-view burn links, meet over WebRTC P2P, and burn rooms on exit.',
      bullets: [
        'Constant-time HMAC email aliases with full inbound header & pixel stripping',
        'Peer-to-peer encrypted WebRTC meetings with host knock admission & optional Vault recordings',
        'RAM-only Double-Ratchet MLS messaging rooms that leave zero disk persistence',
        '4-mode CSPRNG credential sharing and Argon2id vault protection in Stealth Pass',
      ],
      icon: Video,
      badge: 'Executive Defense',
      products: ['Stealth Relay', 'Stealth Pass', 'Stealth Vanish', 'Stealth Meeting', 'Stealth Chat'],
    },
    {
      id: 'client-scheduling-signing',
      title: 'Confidential Client Intake, Scheduling & QES Signing',
      subtitle:
        'Private contact directories, zero-leak calendar bookings, and legally-binding e-signatures.',
      problem:
        'Public booking links expose your daily meeting schedule, cloud contacts leak client lists, and legacy e-signature portals store sensitive signed NDAs and payout instruments in readable cloud databases.',
      solution:
        'Stealth Calendar, Stealth Contacts, Stealth Bookings, and Stealth Sign isolate client workflows end-to-end. Share HMAC-blinded booking slots, sync contacts with CRM deals privately, and execute contracts anchored with Bitcoin OpenTimestamps proofs.',
      bullets: [
        'Public booking links with HMAC-blinded availability concealing private calendars',
        'ML-KEM-768 encrypted calendar timelines hiding attendee lists and locations',
        'Blind-hashed contact & company directories synced directly with Stealth CRM',
        'Client-side PDF signing gated by 6-digit offline PINs with OpenTimestamps proofs',
      ],
      icon: FileSignature,
      badge: 'Clients & Sign',
      products: ['Stealth Calendar', 'Stealth Contacts', 'Stealth Bookings', 'Stealth Sign'],
    },
  ];

  const operationalWorkflows = [
    {
      category: 'Data & Storage Security',
      icon: Server,
      title: 'Unified Multi-Region Sharded Vault',
      description:
        'Mathematical fragmentation of workspace assets across independent storage regions using Shamir Secret Sharing over GF(2^8). Any 2 shards reconstruct ciphertext locally; zero hosting nodes hold readable keys.',
      capabilities: [
        'AES-256-GCM client-side encryption before any byte leaves browser RAM',
        'Blind-hashed filenames, folder trees, and search tokens concealing metadata',
        'Argon2id memory-hard key derivation with biometric passkey unlocking',
        'One combined Stealth Vault pool shared across all workspace apps (2 GB to 3 TB)',
      ],
    },
    {
      category: 'Identity & Communication',
      icon: EyeOff,
      title: 'Zero-Log Communications Fabric',
      description:
        'Eliminate identity correlation and surveillance trails. Ephemeral email aliases, one-time burn links, peer-to-peer calls, and RAM-only messaging operate without retaining message logs or IP graphs.',
      capabilities: [
        'Constant-time HMAC-SHA256 alias lookups with zero plaintext email persistence',
        'Automatic stripping of tracking pixels and originating headers on ingress',
        'Volatile RAM EXIF and GPS metadata bleaching via OffscreenCanvas',
        'Post-quantum NIST FIPS 203 ML-KEM-768 / ML-KEM-1024 hybrid envelopes',
      ],
    },
    {
      category: 'Governance & Workspaces',
      icon: Key,
      title: 'Multi-Workspace RBAC & Compliance',
      description:
        'Operate isolated enclaves per department, client matter, or M&A transaction. Scale seamlessly from 1-user Free enclaves up to 30-user Enterprise workspaces with unified administration.',
      capabilities: [
        'Strict cryptographic workspace isolation preventing cross-matter data leaks',
        'Full suite included on Free, Starter, Pro, and Enterprise tiers',
        'Combined storage pools (2 GB Free, 100 GB Starter, 500 GB Pro, 3 TB Enterprise)',
        'Mobile PWA native workspace switcher for rapid switching across teams',
      ],
    },
  ];

  const faqs = [
    {
      q: 'Are all workspace products included across every enterprise solution and plan?',
      a: 'Yes. Every tier—Free (1 user, 2 GB), Starter (5 users/workspace, 100 GB), Pro (10 users/workspace, 500 GB), and Enterprise (up to 30 users/workspace, 3 TB)—includes complete access to every encrypted application in the StealthRelay suite sharing one combined Stealth Vault storage pool.',
    },
    {
      q: 'How does StealthRelay prevent AI models from reading company contracts and deal decks?',
      a: 'All text, spreadsheets, PDFs, notes, whiteboards, and CRM records are encrypted in your local browser RAM with AES-256-GCM before transmission. Because neither our servers nor any third-party cloud hosts receive decryption keys, cloud crawlers and generative AI copilots cannot parse your content.',
    },
    {
      q: 'How can separate departments, law firm matters, or deals stay isolated?',
      a: 'Workspaces operate as isolated cryptographic silos. You can provision dedicated workspaces for individual client matters, M&A transactions, or family office trusts, with distinct user seats (up to 30 per Enterprise workspace) and unified billing.',
    },
    {
      q: 'Do external clients or deal counterparties need an account to book calls, join meetings, or sign NDAs?',
      a: 'No. External guests can open 1-view Stealth Vanish links, reserve times via Stealth Bookings, join Stealth Meeting lobby rooms, chat via temporary Stealth Chat links, and verify/sign agreements in Stealth Sign directly inside their web browser.',
    },
    {
      q: 'What does 24/7 enterprise onboarding cover?',
      a: 'Pro and Enterprise deployments include dedicated workflow setup assistance across your workspace apps, custom workspace quota scaling, and compliance documentation reviews (GDPR Art. 28 DPA and UK legal frameworks under Secrooq Ltd.).',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>ENTERPRISE SOLUTIONS // ZERO OUTSIDE AI • ZERO LOGS • ZERO TRACE</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Complete Sovereign Solutions
          </h1>

          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto">
            One zero-knowledge application suite engineered for high-trust teams.
          </p>

          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Replace fragmented SaaS vendors across M&amp;A deal rooms, legal client matters, board governance, and family offices. Every document, spreadsheet, call, chat, deal pipeline, and signed contract shares one unified encrypted Vault.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="#solution-pillars"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Explore Solutions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-800 border border-[#E5E7EB] font-bold text-sm transition shadow-2xs cursor-pointer"
            >
              <span>Compare Workspace Tiers</span>
            </Link>
          </div>

          {/* 4-Card Summary Grid */}
          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-6 sm:p-8 shadow-sm max-w-5xl mx-auto text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-6 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Unified Zero Trace Architecture • Client-Side E2EE Active
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-500">
                <span>AES-256-GCM</span>
                <span>•</span>
                <span>GF(2^8) SSS</span>
                <span>•</span>
                <span>FIPS 203 ML-KEM</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  <span>M&amp;A Deal Rooms</span>
                </div>
                <p className="text-[11px] text-slate-500">Vault, Sheet, CRM &amp; Vanish diligence rooms with leak forensics.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Zero-AI Office</span>
                </div>
                <p className="text-[11px] text-slate-500">Writer, Notes, Canvas &amp; Tasks completely isolated from Copilot AI.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Lock className="w-4 h-4 text-purple-600" />
                  <span>Executive Comms</span>
                </div>
                <p className="text-[11px] text-slate-500">Relay aliases, Pass credentials, WebRTC meetings &amp; RAM chat.</p>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <FileSignature className="w-4 h-4 text-amber-600" />
                  <span>Intake &amp; Bitcoin Sign</span>
                </div>
                <p className="text-[11px] text-slate-500">Calendar, Contacts, HMAC Bookings &amp; QES e-signatures.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CORE SOLUTION PILLARS */}
      <section id="solution-pillars" className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold uppercase tracking-wider mb-3 shadow-2xs">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Core Operational Solutions</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Turnkey Defenses for High-Trust Workflows
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed">
              Every solution combines tightly integrated StealthRelay products sharing one cryptographic identity and unified Vault pool.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {solutionPillars.map((sol, idx) => {
              const Icon = sol.icon;
              return (
                <div
                  key={sol.id}
                  className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-7 sm:p-8 flex flex-col justify-between hover:border-[#111111] transition duration-200 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center shadow-xs">
                        <Icon className="w-6 h-6 text-emerald-400" />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-700 bg-white px-3 py-1 rounded-full border border-[#E5E2D9]">
                        {sol.badge}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-xl sm:text-2xl text-[#111111] mb-2">
                      {sol.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mb-5 font-medium leading-relaxed">
                      {sol.subtitle}
                    </p>

                    <div className="space-y-3 mb-6">
                      <div className="p-3.5 bg-rose-50/70 border border-rose-200/60 rounded-xl text-xs sm:text-sm text-rose-900 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-rose-700 mb-1">
                          The Enterprise Threat:
                        </span>
                        {sol.problem}
                      </div>
                      <div className="p-3.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-emerald-700 mb-1">
                          The Sovereign Solution:
                        </span>
                        {sol.solution}
                      </div>
                    </div>

                    <ul className="space-y-2.5 mb-6">
                      {sol.bullets.map((b, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-4 border-t border-[#E8E5DC] mb-4">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Integrated Suite Products
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {sol.products.map((p) => (
                          <span
                            key={p}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E2D9] text-[11px] font-bold text-neutral-800"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E8E5DC] flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-500 font-medium">Solution 0{idx + 1}</span>
                    <Link
                      href="/pricing"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                    >
                      <span>Deploy Solution</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. COMPLETE SUITE MAP */}
      <section className="py-16 sm:py-20 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold uppercase tracking-wider mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Included Suite Modules</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#111111] tracking-tight">
                One Workspace. Unified Encrypted Modules.
              </h2>
            </div>
            <Link
              href="/docs"
              className="text-xs font-bold text-[#111111] hover:underline inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Read Architecture Docs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ALL_16_SOVEREIGN_PRODUCTS.map((product) => (
              <Link
                key={product.id}
                href={product.productHref}
                className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] hover:border-[#111111] transition flex flex-col justify-between gap-2 group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-sm text-[#111111] group-hover:underline">
                      {product.title}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-[#E5E2D9] text-slate-600">
                      {product.categoryLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{product.tagline}</p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1 pt-1">
                  Inspect module <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. OPERATIONAL WORKFLOWS */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 bg-neutral-100 px-3 py-1 rounded-full border border-neutral-200">
              Architectural Blueprints
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight mt-3">
              How Zero Trace Workspaces Operate
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-2 leading-relaxed">
              Every layer of StealthRelay enforces client-side cryptography and compartmentalized access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {operationalWorkflows.map((flow, idx) => {
              const Icon = flow.icon;
              return (
                <div
                  key={idx}
                  className="p-7 rounded-2xl bg-white border border-[#E8E5DC] hover:border-black transition duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center mb-5 shadow-2xs">
                      <Icon className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {flow.category}
                    </span>
                    <h3 className="text-xl font-bold text-[#111111] mt-3 mb-2">{flow.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed mb-5">{flow.description}</p>
                    <ul className="space-y-2 mb-6">
                      {flow.capabilities.map((cap, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#E8E5DC] flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-400">Blueprint 0{idx + 1}</span>
                    <Link
                      href="/pricing"
                      className="text-xs font-bold text-[#111111] hover:underline flex items-center gap-1"
                    >
                      <span>Explore</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SOLUTIONS FAQS */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Enterprise Solutions FAQs
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              Clear answers covering M&amp;A isolation, AI non-training guarantees, and external collaboration.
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

      <SovereignNewsletterBanner
        category="ENTERPRISE DISCLOSURES // ZERO TRACE ARCHITECTURE"
        title="Subscribe to Enterprise Security Advisories"
        description="Receive zero-day advisories, post-quantum architecture briefs, and suite product updates with zero third-party tracking."
        pricingLink={{ href: '/pricing', label: 'View All Plans' }}
      />
    </div>
  );
}
