'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  FileText, 
  ShieldCheck, 
  BotOff, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Sparkles,
  ChevronRight,
  Trash2
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthNotesProductPage() {
  const features = [
    {
      id: "ai-immunity",
      title: "Strict AI Training & Scraping Immunity",
      problem: "Mainstream note apps (Notion, Evernote, Google Keep) feed drafts into large language models to train generative AI and optimize commercial ad algorithms.",
      solution: "Stealth Notes uses strict client-side encryption. Data is converted into encrypted ciphertext in your browser RAM before saving. Cloud AI scrapers see zero plaintext words.",
      bullets: [
        "100% cryptographic isolation from AI crawlers and bots",
        "Zero LLM training, embeddings, or semantic indexing",
        "Protects patent drafts, trade secrets, and executive strategy"
      ],
      icon: BotOff,
      badge: "Zero AI Training"
    },
    {
      id: "zero-telemetry",
      title: "Zero-Telemetry Markdown Writing Canvas",
      problem: "Cloud word processors transmit every keystroke, word hesitation, and spelling mistake back to corporate servers for behavioral profiling.",
      solution: "Stealth Notes is an air-gapped, offline-first Markdown canvas. Text manipulation runs locally without analytical telemetry or network keylogging.",
      bullets: [
        "Pure offline-capable local Markdown processing",
        "Zero background telemetry, heatmaps, or keystroke loggers",
        "Hardware-accelerated AES-256-GCM client storage"
      ],
      icon: FileText,
      badge: "Air-Gapped Canvas"
    },
    {
      id: "encrypted-indexing",
      title: "Blind-Hashed Tag & Category Hierarchy",
      problem: "Cloud servers inspect notebook folders, project tags, and filenames to map your company's operational roadmap and confidential org structure.",
      solution: "All notebook folder trees, tags, and document titles are blind-hashed using HMAC keys derived on your device. The server cannot read what topics you write about.",
      bullets: [
        "Blind HMAC folder and tag relationship trees",
        "Client-side instant full-text search across encrypted memos",
        "Directory structure concealed from server administrators"
      ],
      icon: EyeOff,
      badge: "Concealed Structure"
    },
    {
      id: "ephemeral-auto-wipe",
      title: "Volatile Scratchpad RAM Auto-Wipe",
      problem: "Sensitive passwords, temporary numbers, or rough meeting drafts linger in browser memory and temporary files after closing laptops.",
      solution: "Configurable session timer automatically shreds scratchpad buffers upon tab closure or after 15 minutes of inactivity with active memory zeroization.",
      bullets: [
        "Volatile RAM shredding on tab blur or closure",
        "One-click panic button to wipe local temporary drafts",
        "Zero cached artifacts left in browser disk cache"
      ],
      icon: Trash2,
      badge: "Auto-Shred"
    }
  ];

  const faqs = [
    {
      q: "How do I know third-party AI cannot read my notes?",
      a: "Your browser encrypts your notes with AES-256-GCM using keys held only on your device before sending anything to our servers. Because we receive only encrypted ciphertext, neither we nor any third-party AI can parse or train on your words."
    },
    {
      q: "Can I export my notes if I need to migrate?",
      a: "Yes. Stealth Notes supports one-click exports to standard Markdown (.md), plain text (.txt), or encrypted JSON archives. You are never locked in."
    },
    {
      q: "Does Stealth Notes use cloud spellcheck that sends my text to Google or Microsoft?",
      a: "No. Stealth Notes relies solely on your operating system's offline dictionary. We strictly disable cloud-based spelling and grammar telemetry."
    },
    {
      q: "Can I share a private note with a coworker?",
      a: "Yes. You can generate a self-destructing Stealth Vanish link directly from any note. The recipient reads it once in their browser, after which it burns forever."
    },
    {
      q: "What encryption standards protect my stored notes?",
      a: "We use AES-256-GCM authenticated encryption paired with Argon2id key derivation, reinforced with NIST FIPS 203 post-quantum envelopes."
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
            <span>PRODUCTIVITY // ZERO-AI MEMO SCRATCHPAD</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Notes
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Confidential scratchpad AI cannot train on.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like an invisible diary locked in an unbreakable box. You can write your deepest secrets, patent ideas, and business plans without AI bots or tech giants reading your thoughts to train their robots.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthnotes"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Notes</span>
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
                  Live Scratchpad • Zero-AI Isolated Canvas
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>E2EE Active</span>
                <span>•</span>
                <span>Zero Server Plaintext</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_notes.webp"
              alt="Stealth Notes application interface showing private encrypted markdown scratchpad"
              title="Stealth Notes"
              subtitle="Live Scratchpad • Zero-AI Isolated Canvas & Client-Side Encryption"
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
              <span>Thought Privacy Protection</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Note Apps Fail —<br />And How Stealth Notes Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated cloud AI telemetry, server plaintext logs, and unauthorized training scrapers from executive thinking.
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
                  <Link href="/stealthnotes" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Notes</span>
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
              Stealth Notes FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how our client-side encrypted notes keep your thoughts private.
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
