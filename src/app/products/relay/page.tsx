'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  Mail, 
  ShieldCheck, 
  ArrowRight, 
  Lock, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle2, 
  Zap, 
  EyeOff, 
  Globe,
  Sparkles,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthRelayProductPage() {
  const features = [
    {
      id: "alias-shielding",
      title: "One-Click Ephemeral Email Aliasing",
      problem: "When you give your real email to newsletter forms, online stores, or SaaS tools, it gets sold to data brokers and exposed in recurring credential leaks.",
      solution: "Stealth Relay instantly mints cryptographic email masks that forward incoming messages directly to your real inbox without ever revealing your true identity.",
      bullets: [
        "Create custom or randomly generated aliases on the fly",
        "Zero server plaintext retention of forwarded email bodies",
        "Seamless forwarding to your personal Gmail, Proton, or custom domain"
      ],
      icon: EyeOff,
      badge: "Inbound Protection"
    },
    {
      id: "srs-reply",
      title: "SRS Bidirectional Reply Masking",
      problem: "Standard forwarders leak your real identity the moment you hit 'Reply' because your personal email client sends messages from your true address.",
      solution: "Our Sender Rewriting Scheme (SRS) proxy automatically intercepts outbound replies and relays them back through the mask, keeping your real inbox private forever.",
      bullets: [
        "Cryptographic reply routing preserves anonymity on outbound replies",
        "Automatic DKIM and SPF signature preservation prevents spam filtering",
        "Full support for attachments and rich-text email exchanges"
      ],
      icon: RefreshCw,
      badge: "Outbound Masking"
    },
    {
      id: "breach-killswitch",
      title: "Instant Compromise Killswitch",
      problem: "When a service suffers a data breach, hackers and spammers target your inbox indefinitely, forcing you into tedious spam filters or changing email addresses.",
      solution: "Switch off or permanently incinerate any compromised alias with one click. Spammers and attackers immediately hit a hard 550 bounce error.",
      bullets: [
        "One-click deactivation halts all incoming messages instantly",
        "Optional auto-burn timers that purge aliases after a specified duration",
        "Audit log showing every blocked spam attempt without storing email content"
      ],
      icon: AlertTriangle,
      badge: "Zero-Downtime Defense"
    },
    {
      id: "domain-isolation",
      title: "Sovereign Custom Domain Binding",
      problem: "Using shared email forwarding domains allows sophisticated tracking algorithms to correlate multiple accounts back to the same privacy service user.",
      solution: "Bind your own sovereign DNS records (MX, SPF, DKIM) to Stealth Relay. Run unlimited private masks on your personal vanity domain with edge isolation.",
      bullets: [
        "Bring your own custom domain with simple DNS verification",
        "Unlimited sub-addresses and wildcards for complete department isolation",
        "Strict DMARC enforcement blocks any spoofing attempts from external actors"
      ],
      icon: Globe,
      badge: "Enterprise Sovereignty"
    }
  ];

  const faqs = [
    {
      q: "Can the recipient tell that I am sending from an email alias?",
      a: "No. The recipient only ever sees the alias address (e.g. secure.alias912@stealthrelay.com or your custom domain). Your true email address is cryptographically stripped and never present in headers or metadata."
    },
    {
      q: "Does Stealth Relay read or store the contents of forwarded emails?",
      a: "Never. Stealth Relay operates on a zero-knowledge, zero-log pipeline. Forwarding occurs in volatile RAM buffers on edge servers and is flushed the instant the message is dispatched to your real inbox."
    },
    {
      q: "What happens when I kill or turn off an alias?",
      a: "The alias stops accepting incoming mail immediately. Senders receive a permanent '550 Mailbox Unavailable' bounce code. No messages are retained or stored."
    },
    {
      q: "Can I reply to emails sent to my alias without revealing my real identity?",
      a: "Yes! Stealth Relay uses automatic Sender Rewriting Scheme (SRS). When you reply from your standard email client, the message routes through Stealth Relay, swaps the 'From' address back to your alias, and delivers it cleanly to the sender."
    },
    {
      q: "Can I use my own domain with Stealth Relay?",
      a: "Yes. Pro and Enterprise plans allow you to link custom domains. You simply add our MX, SPF, and DKIM DNS records, and you can generate unlimited masks on your personal or company domain."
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
            <span>FOUNDATION SERVICE // ZERO-KNOWLEDGE EMAIL MASKING</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Relay
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Disposable email masks that keep your real inbox invisible.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a bulletproof forwarding address. Never expose your personal email to websites, newsletter forms, or platforms that get hacked. Forward messages in volatile RAM and kill compromised masks with a single click.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthrelay"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Relay</span>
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
                  Live Relay Dashboard • Dynamic Masking Engine
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>SRS Proxy Armed</span>
                <span>•</span>
                <span>Zero Server Plaintext</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_relay.webp"
              alt="Stealth Relay application dashboard showing active email masks and controls"
              title="Stealth Relay"
              subtitle="Live Relay Dashboard • Dynamic Masking Engine & SRS Proxy"
              badge="SRS Proxy Armed"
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
              <Lock className="w-3.5 h-3.5 text-slate-800" />
              <span>Architected Against Digital Tracking</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Why Traditional Inboxes Fail — And How Relay Fixes It
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed">
              Every feature is built from first principles to isolate your personal identity and eliminate persistent spam vectors.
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
                        <Icon className="w-6 h-6 text-white" />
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
                      href="/stealthrelay"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                    >
                      <span>Try In Relay</span>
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
              Stealth Relay FAQs
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              Clear, simple answers explaining how your email identity remains protected.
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
