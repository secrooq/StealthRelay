'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  Flame, 
  ShieldCheck, 
  ArrowRight, 
  Lock, 
  Clock, 
  KeyRound, 
  CheckCircle2, 
  ShieldAlert, 
  FileLock2, 
  Zap, 
  ServerOff,
  Trash2
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthVanishProductPage() {
  const features = [
    {
      id: "ram-burn",
      title: "RAM-Only Auto-Burn on First Read",
      problem: "Sensitive credentials, recovery seeds, and contracts pasted into Slack, Teams, or email leave permanent digital trails in chat logs, device caches, and cloud backups.",
      solution: "Stealth Vanish holds secret payloads in volatile RAM buffers. The exact millisecond the recipient opens the link, the payload is served once and aggressively purged forever.",
      bullets: [
        "Single-use link evaporates immediately upon initial access",
        "Subsequent clicks or page refreshes return a permanent 404",
        "Memory buffers are aggressively zeroized upon read"
      ],
      icon: Flame,
      badge: "One-Time Shredding"
    },
    {
      id: "client-encryption",
      title: "Zero-Knowledge Client-Side AES-256-GCM",
      problem: "Cloud servers and intermediaries can inspect secret payloads in transit or extract unencrypted strings from backend database backups and storage volumes.",
      solution: "All payloads are encrypted directly in your browser before upload. The decryption key resides exclusively in the URL hash fragment (#), which web browsers never send to the server.",
      bullets: [
        "Decryption key never touches StealthRelay servers",
        "Hardware-accelerated browser Web Cryptography API",
        "Even subpoenas or database dumps cannot yield plaintext content"
      ],
      icon: Lock,
      badge: "Zero-Knowledge Cipher"
    },
    {
      id: "ttl-safeguards",
      title: "Configurable Time-To-Live (TTL) Auto-Purge",
      problem: "Forgotten secret links lingering indefinitely in inboxes create a ticking time bomb if an employee's computer or email account is compromised in the future.",
      solution: "Set strict countdown timers ranging from 5 minutes to 7 days. If the recipient does not open the link before the deadline, the payload self-destructs unread.",
      bullets: [
        "Granular expiration timers from 5 minutes to 7 days",
        "Automated background cron aggressively deletes unread payloads",
        "Clear status indicators showing whether link is active or expired"
      ],
      icon: Clock,
      badge: "Time-To-Live Control"
    },
    {
      id: "passphrase-gating",
      title: "Passphrase & Unfurl Bot Defense",
      problem: "Chat applications (like Slack, iMessage, and Discord) send automated link preview bots that prematurely access URLs, accidentally burning secret links before recipients open them.",
      solution: "Require a pre-shared passphrase or confirmation click before decryption triggers. Bots and scrapers cannot trigger the burn mechanism.",
      bullets: [
        "Optional secondary password required for payload decryption",
        "Anti-bot verification prevents automated crawler pre-fetching",
        "Protection against man-in-the-middle link interception"
      ],
      icon: KeyRound,
      badge: "Bot-Proof Armor"
    }
  ];

  const faqs = [
    {
      q: "What happens the moment someone opens a secret link?",
      a: "The encrypted ciphertext is downloaded to the recipient's browser, decrypted in their device memory using the key in the URL hash, and immediately erased from our servers. Refreshing the page returns a permanent 404 Not Found."
    },
    {
      q: "Can StealthRelay read the passwords or files I send?",
      a: "No. The encryption key is generated locally in your browser and placed after the '#' symbol in the URL. By internet standards (RFC 3986), browsers never transmit the fragment identifier to any server."
    },
    {
      q: "Will Slack, WhatsApp, or email preview bots accidentally burn my link?",
      a: "No. Stealth Vanish includes a manual 'Reveal Secret' button or optional passphrase gating. Automated crawlers and link unfurlers cannot trigger the decryption burn mechanism."
    },
    {
      q: "What types of secrets can I send with Stealth Vanish?",
      a: "You can send confidential text (passwords, private API keys, 2FA recovery codes, crypto seeds, confidential notes) as well as encrypted attachments (PDFs, spreadsheets, images, contracts) up to 50MB."
    },
    {
      q: "Can a burned secret ever be recovered by anyone?",
      a: "No. Once a secret is burned, its database record and memory buffer are completely wiped. We do not maintain historical logs or shadow copies of secret payloads."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION (x.ai style) */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>FOUNDATION SERVICE // RAM-ONLY EPHEMERAL SHREDDING</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Vanish
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Secret links that burn into dust the second they are read.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Send API keys, passwords, bank wire instructions, or sensitive deal terms without leaving a permanent record in chat logs or email threads. Once opened, the data evaporates forever from memory and disk.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthvanish"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Vanish</span>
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
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Live Vanish Workspace • Ephemeral Payload Engine
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>AES-256-GCM Fragment</span>
                <span>•</span>
                <span>RAM-Only Shredding</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_vanish.webp"
              alt="Stealth Vanish application interface showing secret link creation and auto-burn controls"
              title="Stealth Vanish"
              subtitle="Live Vanish Workspace • Ephemeral Payload Engine & RAM-Only Shredding"
              badge="RAM-Only Shredding"
              isHeroShowcase={true}
              priority
            />
          </div>
        </div>
      </section>

      {/* 2. CORE PROBLEMS SOLVED & 4 FEATURE DEEP DIVES */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold uppercase tracking-wider mb-3 shadow-2xs">
              <Trash2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Engineered For Zero Forensic Recovery</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Why Shared Secrets Leak — And How Vanish Protects Them
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed">
              Eliminate accidental exposure in chat histories, email threads, and server backups with one-time client-encrypted burn links.
            </p>
          </div>

          {/* 4 Feature Deep-Dives in 2x2 Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {features.map((f, idx) => {
              const Icon = f.icon;
              return (
                <div 
                  key={f.id}
                  className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-7 sm:p-8 flex flex-col justify-between hover:border-[#111111] transition duration-200 shadow-2xs group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center shadow-xs">
                        <Icon className="w-6 h-6 text-amber-400" />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-600 bg-white px-3 py-1 rounded-full border border-[#E5E2D9]">
                        {f.badge}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-xl sm:text-2xl text-[#111111] mb-4">
                      {f.title}
                    </h3>

                    {/* Threat & Solution Narrative */}
                    <div className="space-y-3 mb-6">
                      <div className="p-3.5 bg-rose-50/70 border border-rose-200/60 rounded-xl text-xs sm:text-sm text-rose-900 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-rose-700 mb-1">
                          The Problem:
                        </span>
                        {f.problem}
                      </div>
                      <div className="p-3.5 bg-white border border-[#E5E2D9] rounded-xl text-xs sm:text-sm text-slate-700 leading-relaxed">
                        <span className="font-bold uppercase tracking-wider block font-mono text-[11px] text-emerald-700 mb-1">
                          The Sovereign Fix:
                        </span>
                        {f.solution}
                      </div>
                    </div>

                    {/* Capability Bullets */}
                    <ul className="space-y-2.5 mb-6">
                      {f.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-[#E8E5DC] flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-500 font-medium">Feature 0{idx + 1}</span>
                    <Link
                      href="/stealthvanish"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                    >
                      <span>Burn In Vanish</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. PRODUCT-SPECIFIC FAQS */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Stealth Vanish FAQs
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              Clear, simple answers explaining how your ephemeral secrets are destroyed.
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
