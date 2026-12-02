'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  CheckSquare, 
  ShieldCheck, 
  Kanban, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Layers,
  ChevronRight,
  Flame
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthTasksProductPage() {
  const features = [
    {
      id: "blind-kanban",
      title: "Blind-Hashed Kanban Columns & Cards",
      problem: "Standard cloud project trackers (Jira, Asana, Trello) expose your entire product roadmap, legal defense strategies, and launch dates to corporate staff and hackers.",
      solution: "Stealth Tasks encrypts task titles, descriptions, and custom labels on your computer before saving. Servers store only random cryptographic blobs.",
      bullets: [
        "Client-side encrypted kanban boards and checklists",
        "Concealed column names, due dates, and sprint tags",
        "Zero visibility into corporate milestones or sprint goals"
      ],
      icon: Kanban,
      badge: "Encrypted Kanban"
    },
    {
      id: "zero-log-assignment",
      title: "Zero-Knowledge Task Assignment & Roles",
      problem: "Activity feeds and task assignments broadcast organizational charts, specialist roles, and confidential executive teams to monitoring systems.",
      solution: "Assignees are linked via blind cryptographic public keys. The cloud coordinator handles real-time task moves without knowing who is assigned to what.",
      bullets: [
        "Cryptographically masked user identifiers",
        "Zero corporate org-chart or team-role leakage",
        "End-to-end encrypted notification triggers"
      ],
      icon: EyeOff,
      badge: "Blind Roles"
    },
    {
      id: "milestone-timeline",
      title: "Encrypted Milestone Sprints & Timelines",
      problem: "Predictable audit trails and milestone calendars allow competitors and data brokers to deduce sensitive M&A closing dates and patent timelines.",
      solution: "Timelines and sprint deadlines are hashed with deterministic local salting. Only authenticated project collaborators can compute and view the schedule.",
      bullets: [
        "Cryptographic timeline obfuscation",
        "Protects M&A deal execution and vulnerability patching schedules",
        "Tamper-evident cryptographic milestone proofs"
      ],
      icon: CheckSquare,
      badge: "Timeline Guard"
    },
    {
      id: "project-burn",
      title: "Instant Project Purge & Key Shredding",
      problem: "Decommissioned projects leave permanent database backups that can be subpoenaed or leaked years after an initiative has concluded.",
      solution: "When a secret project completes, a single click shreds the project encryption key envelope, rendering all associated cards and attachments mathematically dead.",
      bullets: [
        "Instant cryptographic key destruction",
        "Turns all project cards and comments into unrecoverable noise",
        "Mathematical certainty of data elimination"
      ],
      icon: Flame,
      badge: "Instant Purge"
    }
  ];

  const faqs = [
    {
      q: "Can team members collaborate if task cards are encrypted?",
      a: "Yes. When you invite team members to a board, their public keys are used to encrypt the board key. Authorized members decrypt cards smoothly in their browser with zero latency."
    },
    {
      q: "Can server admins or cloud providers see my project deadlines?",
      a: "No. All dates, milestones, task names, and descriptions are encrypted on your local machine using AES-256-GCM before syncing to storage."
    },
    {
      q: "Does Stealth Tasks support attachments and checklists?",
      a: "Yes. All checklists, sub-tasks, and file attachments are encrypted with the board's cryptographic key and stored across our sovereign zero-knowledge architecture."
    },
    {
      q: "What happens when I delete a board?",
      a: "The unique master key for that board is permanently destroyed from memory and our key envelope. Without the key, the encrypted board data is mathematically impossible to recover."
    },
    {
      q: "Can I sync tasks with my schedule?",
      a: "Yes. Stealth Tasks seamlessly links with Stealth Calendar using local end-to-end encrypted signals without leaking event names to external services."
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
            <span>PRODUCTIVITY // BLIND-HASHED KANBAN ENGINE</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Tasks
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Private project kanban with blind-hashed task titles.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a secret mission board where all the task cards are written in invisible ink. You and your team can organize important projects, deadlines, and checklists without anyone spying on your goals.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthtasks"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Tasks</span>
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
                  Live Kanban Board • Blind-Hashed Task Pipeline
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>Encrypted Titles</span>
                <span>•</span>
                <span>Zero Server Plaintext</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_tasks.webp"
              alt="Stealth Tasks application interface showing private encrypted project kanban"
              title="Stealth Tasks"
              subtitle="Live Kanban Board • Blind-Hashed Task Pipeline & Zero Server Plaintext"
              badge="Encrypted Titles"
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
              <span>Project Blueprint Immunity</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Task Trackers Fail —<br />And How Stealth Tasks Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated plaintext roadmap leaks and organizational tracking with client-encrypted kanban workflows.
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
                  <Link href="/stealthtasks" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Tasks</span>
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
              Stealth Tasks FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how blind-hashed kanban boards protect your company initiatives.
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
