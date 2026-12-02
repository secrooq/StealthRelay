import Link from 'next/link';
import {
  Layers,
  LayoutGrid,
  Download,
  HardDrive,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Lock,
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export const metadata = {
  title: 'Stealth Canvas — Encrypted Infinite Whiteboards & Visual Diagrams',
  description:
    'Map system architectures, Kanban roadmaps, M&A diagrams, and mind maps inside a zero-knowledge infinite canvas with 44+ executive templates.',
};

export default function StealthCanvasProductPage() {
  const features = [
    {
      id: 'zero-knowledge-vectors',
      title: 'Zero-Knowledge Vector & Diagram Encryption',
      problem:
        'Visual collaboration platforms (Miro, FigJam, Lucidchart) render org charts, product architectures, and attack diagrams in plaintext on third-party servers.',
      solution:
        'Stealth Canvas encrypts every shape, connector, sticky note, and frame in browser RAM via AES-256-GCM before persisting binary state to your Stealth Vault.',
      bullets: [
        'Client-side encryption over nodes, edges, text labels, and freehand strokes',
        'Interactive pan/zoom infinite workspace powered cleanly in browser memory',
        'Zero server-side thumbnail or OCR indexing leaks',
      ],
      icon: Layers,
      badge: 'E2EE Vector Engine',
    },
    {
      id: 'executive-templates',
      title: '44+ Curated Architecture & Strategy Templates',
      problem:
        'Teams waste hours starting system blueprints, sprint boards, or M&A deal flows from empty canvases.',
      solution:
        'Launch instantly from 44+ local templates spanning Kanban boards, flowcharts, system architectures, roadmaps, and mind maps without contacting external template CDNs.',
      bullets: [
        'Kanban, flowchart, roadmap, mind map, and architecture starter boards',
        'Local template instantiation with zero telemetry callbacks',
        'Organize boards by encrypted workspace category and tags',
      ],
      icon: LayoutGrid,
      badge: '44+ Templates',
    },
    {
      id: 'clean-local-exports',
      title: 'Offline JSON Import & Clean Visual Export',
      problem:
        'Many diagramming apps route diagram exports through cloud headless renderers that snapshot and log sensitive schematics.',
      solution:
        'Export and re-import complete diagram definitions directly inside your browser sandbox with zero remote rendering pipelines.',
      bullets: [
        'Direct JSON state import/export in local memory',
        'No remote SVG/PNG rasterization servers accessing your blueprints',
        'Full undo/redo history preserved per encrypted board',
      ],
      icon: Download,
      badge: 'Local Export',
    },
    {
      id: 'unified-vault-storage',
      title: 'Shared Stealth Vault Persistence Across Workspace',
      problem:
        'Keeping whiteboards disconnected from project tasks, documents, and confidential vaults fragments team security controls.',
      solution:
        'Every Stealth Canvas board stores cleanly in your unified Stealth Vault pool, inheriting workspace access rules, Trash retention, and Shamir protection.',
      bullets: [
        'Uses combined multi-region Stealth Vault quota across your workspace',
        '30-day recoverable Trash & instant permanent shred options',
        'Seamless pairing with Stealth Tasks and Stealth Writer',
      ],
      icon: HardDrive,
      badge: 'Unified Vault',
    },
  ];

  const faqs = [
    {
      q: 'What can I build inside Stealth Canvas?',
      a: 'You can build infinite whiteboards, technical system architectures, M&A timelines, product roadmaps, flowcharts, mind maps, and custom Kanban boards using 44+ built-in templates or from scratch.',
    },
    {
      q: 'Can hosting servers inspect images or diagrams on my canvas?',
      a: 'No. Canvas JSON graphs and visual payloads are encrypted locally inside your browser before transmission, so our storage nodes only store unreadable ciphertext.',
    },
    {
      q: 'Are templates fetched from external third-party servers?',
      a: 'No. Templates are bundled cleanly within the client workspace so initializing a board creates zero external tracking beacons.',
    },
    {
      q: 'How is storage counted for Stealth Canvas boards?',
      a: 'All saved canvases count smoothly against your workspace’s combined Stealth Vault pool shared across your entire StealthRelay suite.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>PRODUCTIVITY // INFINITE E2EE WHITEBOARD</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Canvas
          </h1>

          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Private infinite whiteboards, flowcharts, and Kanban boards.
          </p>

          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Sketch network architectures, strategic roadmaps, mind maps, and deal workflows using 44+ executive templates while every node stays cryptographically sealed on your machine.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthcanvas"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Canvas</span>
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
                  Live Canvas Hub • 44+ Zero-Knowledge Templates
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>AES-256-GCM</span>
                <span>•</span>
                <span>GF(2^8) SSS</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_canvas_v3.webp"
              alt="Stealth Canvas interactive Kanban and mindmap encrypted board"
              title="Stealth Canvas"
              subtitle="Infinite E2EE Whiteboard, Flowcharts, Mind Maps & Kanban"
              badge="E2EE Active"
              isHeroShowcase={true}
              priority
              gallery={[
                {
                  src: '/screenshots/stealth_canvas_v3.webp',
                  alt: 'Stealth Canvas interactive Kanban and mindmap encrypted board',
                  label: 'Interactive Board',
                },
                {
                  src: '/screenshots/stealth_canvas_hub_v3.webp',
                  alt: 'Stealth Canvas encrypted template gallery and workspace hub',
                  label: 'Canvas & Templates',
                },
              ]}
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
              <span>Visual IP Protection</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Whiteboards Leak Blueprints —<br />And How Stealth Canvas Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              Design freely on an infinite canvas without handing your org charts or proprietary topologies to cloud crawlers.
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
                  <Link href="/stealthcanvas" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Canvas</span>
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
              Stealth Canvas FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Quick answers on how our encrypted infinite whiteboard protects visual architecture diagrams.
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
