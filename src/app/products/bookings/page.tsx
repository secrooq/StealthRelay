'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  CalendarCheck, 
  ShieldCheck, 
  Clock, 
  Bot, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Video,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthBookingsProductPage() {
  const features = [
    {
      id: "zero-knowledge-availability",
      title: "Zero-Knowledge Availability Verification",
      problem: "Public scheduling links (Calendly, Cal.com) reveal your entire daily meeting density, flight schedules, and open working hours to competitors and scrapers.",
      solution: "Stealth Bookings evaluates availability locally on your device. The public page presents only mathematically verified booking slots without disclosing calendar density.",
      bullets: [
        "Zero schedule density leakage or historical pattern exposure",
        "Cryptographically blinded free/busy verification",
        "Protects executive itineraries and critical meeting slots"
      ],
      icon: Clock,
      badge: "Zero-Knowledge Slots"
    },
    {
      id: "ephemeral-booking-channel",
      title: "RAM-Only Ephemeral Booking Records",
      problem: "Booking notes, attendee email addresses, and negotiation topics remain stored in third-party scheduling databases indefinitely.",
      solution: "Guest submissions and meeting details are encrypted with your public key upon submission. Meeting records auto-purge from servers once the session concludes.",
      bullets: [
        "Client-side encrypted booking questionnaires and notes",
        "Automated post-meeting record shredding",
        "Zero persistent plaintext retained on scheduling relays"
      ],
      icon: Lock,
      badge: "Ephemeral Data"
    },
    {
      id: "anti-bot-turnstile",
      title: "Stateless Anti-Bot & Calendar Spam Protection",
      problem: "Automated bots and competitors flood public booking pages with bogus appointments to lock up your schedule and tie up team bandwidth.",
      solution: "Integrated cryptographic anti-bot verification and deterministic edge rate limiting reject automated crawlers before calendar slots can be reserved.",
      bullets: [
        "Invisible stateless bot verification on booking endpoints",
        "Anti-flooding and calendar slot hijacking defense",
        "Deterministic rate-limiting without persistent IP logging"
      ],
      icon: Bot,
      badge: "Bot Defense"
    },
    {
      id: "p2p-meeting-binding",
      title: "Direct Stealth Meeting WebRTC Binding",
      problem: "Scheduling apps force you to generate Google Meet or Zoom URLs, routing confidential conversations through third-party surveillance infrastructure.",
      solution: "Stealth Bookings automatically provisions an ephemeral Stealth Meeting room with peer-to-peer WebRTC streaming and zero server-side recording.",
      bullets: [
        "Auto-provisions peer-to-peer WebRTC meeting rooms",
        "Zero cloud relays recording or transcribing discussions",
        "Single-use cryptographic room tokens burn upon call completion"
      ],
      icon: Video,
      badge: "WebRTC P2P"
    }
  ];

  const faqs = [
    {
      q: "How does Stealth Bookings check my availability without reading my calendar?",
      a: "Your browser creates a zero-knowledge availability schedule bitmap using cryptographic commitments. Visitors can see if a slot is open without learning anything else about your day."
    },
    {
      q: "Do people booking time with me need a StealthRelay account?",
      a: "No. Anyone can book a meeting with you via your public booking link. Their confirmation details and meeting link work directly in any modern web browser."
    },
    {
      q: "Can scrapers or competitors see my daily meeting density?",
      a: "No. Traditional tools leak when you are busy versus free across the day. Stealth Bookings normalizes slot availability to prevent timing-analysis reconnaissance."
    },
    {
      q: "Are custom intake questions and notes encrypted?",
      a: "Yes. When a booker enters their name, email, or meeting agenda, the payload is encrypted in their browser using your public key. Only you can decrypt it."
    },
    {
      q: "How does email notification work without leaking my real address?",
      a: "Confirmations and reminders are routed through Stealth Relay disposable masks, ensuring neither party exposes their private email address."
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
            <span>PRODUCTIVITY // ZERO-LEAK CALENDAR SCHEDULER</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Bookings
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Public scheduling with zero metadata leaks.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a smart invitation card. People can pick an open time to meet with you without seeing anything else on your schedule, who you're meeting earlier, or where you're traveling.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthbookings"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Bookings</span>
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
                  Live Booking Portal • Zero-Leak Availability Engine
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>HMAC Verified</span>
                <span>•</span>
                <span>Turnstile Protected</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_bookings_v3.webp"
              alt="Stealth Bookings 3-column scheduling portal showing available dates and time slots"
              title="Stealth Bookings"
              subtitle="Live Booking Portal • Zero-Leak Availability Engine & HMAC Protection"
              badge="HMAC Verified"
              gallery={[
                {
                  src: '/screenshots/stealth_bookings_v3.webp',
                  alt: 'Stealth Bookings 3-column calendar and available time slots selector',
                  label: 'Calendar & Time Slots',
                },
                {
                  src: '/screenshots/stealth_bookings_form_v3.webp',
                  alt: 'Stealth Bookings confidential appointment reservation form',
                  label: 'Appointment Form',
                },
              ]}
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
              <CalendarCheck className="w-3.5 h-3.5 text-slate-700" />
              <span>Availability Confidentiality</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Public Schedulers Fail —<br />And How Stealth Bookings Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated schedule density scraping, third-party database logs, and video platform middleman leaks.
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
                  <Link href="/stealthbookings" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Bookings</span>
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
              Stealth Bookings FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how zero-knowledge availability scheduling works.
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
