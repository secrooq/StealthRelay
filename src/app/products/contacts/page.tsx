'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  Contact, 
  ShieldCheck, 
  Search, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Share2,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthContactsProductPage() {
  const features = [
    {
      id: "blind-search",
      title: "Blind-Search Cryptographic Indexing",
      problem: "When searching for contacts in standard address books, search queries are sent in plaintext, revealing executive targets and investigative leads.",
      solution: "Stealth Contacts computes homomorphic HMAC search tokens locally. The server matches hashed query tokens without ever learning the names or numbers.",
      bullets: [
        "Zero-knowledge blind cryptographic indexing",
        "Search your private address book without server decryption",
        "Protects high-stakes whistleblowers, VIPs, and legal sources"
      ],
      icon: Search,
      badge: "Blind-Hashed Search"
    },
    {
      id: "social-graph-isolation",
      title: "Total Social-Graph & Ad Network Isolation",
      problem: "Modern mobile OS platforms and ad brokers harvest address books to build behavioral social graphs, linking your contacts to third-party databases.",
      solution: "Stealth Contacts operates inside a cryptographically sealed sandbox. Zero contact data is synced to Google, Apple, Meta, or advertising networks.",
      bullets: [
        "100% air-gapped from mobile OS address book scrapers",
        "Prevents shadow-profiling and social-graph mapping",
        "Complete insulation against contact scraping subpoenas"
      ],
      icon: EyeOff,
      badge: "Graph Isolation"
    },
    {
      id: "encrypted-notes-tags",
      title: "Encrypted Relationship Fields & VIP Notes",
      problem: "Private notes about negotiation leverage, family details, or private meeting logs stored in CRMs leak during cloud data breaches.",
      solution: "All custom notes, emergency phone numbers, and encrypted tags are sealed using AES-256-GCM. Decryption keys stay strictly in your local device enclave.",
      bullets: [
        "AES-256-GCM sealed custom relationship fields",
        "Encrypted VIP tags, deal roles, and personal memos",
        "Never indexed or processed by external analytics engines"
      ],
      icon: Lock,
      badge: "Encrypted Notes"
    },
    {
      id: "instant-burn",
      title: "Emergency Single-Click Contact Purge",
      problem: "During border crossings, device seizures, or hostile raids, personal address books can be physically inspected and copied.",
      solution: "A dedicated panic switch shreds the local cryptographic contact key in milliseconds, reducing the local cache to unrecoverable mathematical noise.",
      bullets: [
        "Instant local memory and cache cryptographic zeroization",
        "Physical inspection resistance for cross-border travel",
        "Full recovery available via your off-site 24-word passkey kit"
      ],
      icon: ShieldCheck,
      badge: "Panic Switch"
    }
  ];

  const faqs = [
    {
      q: "How does blind search work without the server reading my contacts?",
      a: "When you type a search letter, your browser generates a mathematical cryptographic token using an HMAC key only you possess. The server finds the matching ciphertext token without ever knowing what letters you typed or who the contact is."
    },
    {
      q: "Can third-party apps or ad trackers access my Stealth Contacts?",
      a: "No. Stealth Contacts does not connect to system address book APIs that WhatsApp, LinkedIn, or Google scan. It remains inside our zero-knowledge enclave."
    },
    {
      q: "Can I import my existing contacts from iPhone, Android, or Google?",
      a: "Yes. You can import standard vCard (.vcf) or CSV files. Your browser encrypts every record in memory before uploading, ensuring zero plaintext ever reaches our cloud."
    },
    {
      q: "Are phone numbers and email addresses readable by your staff?",
      a: "Never. All fields—including names, phones, emails, and notes—are encrypted client-side with AES-256-GCM. We hold zero master keys to decrypt your contacts."
    },
    {
      q: "What happens if I lose my computer or phone?",
      a: "You can restore your encrypted contacts instantly on a new device using your biometric passkey or your private 24-word emergency recovery kit."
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
            <span>PRODUCTIVITY // ZERO-KNOWLEDGE ADDRESS BOOK</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Contacts
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Encrypted address book with blind-search indexing.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a secret little black book written in invisible ink. You can save your most important phone numbers and email addresses knowing that phone companies, ad brokers, and hackers can never steal your contact list.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthcontacts"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Contacts</span>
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
                  Live Address Book • Blind-Indexed Vault
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>HMAC Search Armed</span>
                <span>•</span>
                <span>Zero Plaintext Stored</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_contacts.webp"
              alt="Stealth Contacts application interface showing encrypted address book with blind search"
              title="Stealth Contacts"
              subtitle="Live Address Book • Blind-Indexed Vault & HMAC Search Armed"
              badge="HMAC Search Armed"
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
              <span>Contact Network Immunity</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Cloud Address Books Fail —<br />And How Stealth Contacts Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated cloud contact scraping, social-graph profiling, and plaintext search queries from address books.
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
                  <Link href="/stealthcontacts" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Contacts</span>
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
              Stealth Contacts FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how blind-search cryptographic indexing protects your address book.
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
