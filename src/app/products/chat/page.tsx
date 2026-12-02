'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  MessageSquare, 
  ShieldCheck, 
  Flame, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Zap,
  ChevronRight,
  ServerOff
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthChatProductPage() {
  const features = [
    {
      id: "ram-buffers",
      title: "RAM-Only Ephemeral Message Buffers",
      problem: "Commercial messaging platforms (Slack, Teams, Telegram, WhatsApp) retain searchable message archives on central servers forever, vulnerable to subpoenas and hacks.",
      solution: "Stealth Chat holds messages exclusively in browser volatile RAM. Messages are never written to server disks, and vanish completely when the chat room is closed.",
      bullets: [
        "Pure RAM-only memory architecture — zero disk writes",
        "Instant conversation vaporization when browser tab closes",
        "Permanent immunity to database leaks and retrospective discovery"
      ],
      icon: ServerOff,
      badge: "RAM-Only Memory"
    },
    {
      id: "double-ratchet",
      title: "Double Ratchet Ephemeral Forward Secrecy",
      problem: "If an encryption key is ever intercepted in the future, all past historical messages can be decrypted retrospectively.",
      solution: "Stealth Chat utilizes the Double Ratchet key protocol. Every single message derives a brand-new ephemeral key that is shredded immediately after decryption.",
      bullets: [
        "Unique cryptographic ratcheting key per individual message",
        "Unbreakable forward secrecy and future secrecy guarantees",
        "Past messages cannot be decrypted even if active device is seized"
      ],
      icon: Lock,
      badge: "Double Ratchet"
    },
    {
      id: "metadata-free-webrtc",
      title: "Metadata-Free Peer-to-Peer Signaling",
      problem: "Central chat servers log message timestamps, IP addresses, online statuses, and communication graphs even when text is end-to-end encrypted.",
      solution: "Messages flow directly between participants' browsers over WebRTC encrypted data channels. The signaling server merely brokers initial handshake and forgets IP records.",
      bullets: [
        "Direct browser-to-browser encrypted WebRTC data channels",
        "Zero communication graph logging or metadata collection",
        "Ephemeral peer IDs with no phone numbers or emails required"
      ],
      icon: Zap,
      badge: "Peer-to-Peer"
    },
    {
      id: "panic-killswitch",
      title: "Emergency Single-Tap Room Incinerator",
      problem: "Hostile inspections, border crossings, or unexpected visitors can catch active confidential executive discussions on screen.",
      solution: "An instant incinerator key zeroizes all active conversation memory buffers, scrambles the local WebRTC session, and redirects to a neutral dummy URL.",
      bullets: [
        "Sub-millisecond memory buffer zeroization",
        "Instant room dissolution for all connected peers",
        "Zero forensic trace recoverable from RAM or browser storage"
      ],
      icon: Flame,
      badge: "Room Incinerator"
    }
  ];

  const faqs = [
    {
      q: "Are chat messages saved on any server?",
      a: "Never. Messages exist strictly in volatile RAM memory on the participants' devices. No server database ever stores plaintext or encrypted chat logs."
    },
    {
      q: "What happens when I close the browser tab?",
      a: "The cryptographic session keys in memory are wiped immediately. The room is dissolved and the conversation disappears forever."
    },
    {
      q: "Can I share images or files inside Stealth Chat?",
      a: "Yes. Files and photos are encrypted in your browser RAM and streamed directly peer-to-peer to your counterpart. They are never uploaded to a cloud storage bucket."
    },
    {
      q: "Do I need a phone number, email, or username to chat?",
      a: "No. You join chat rooms via a single-use cryptographic invite link or room token. No personal identity is ever linked to the session."
    },
    {
      q: "Can an internet provider or network eavesdropper intercept messages?",
      a: "No. Traffic is encrypted using WebRTC DTLS-SRTP and AES-256-GCM. Network snoopers only see randomized encrypted packet noise."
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
            <span>COMMUNICATION // EPHEMERAL PEER-TO-PEER CHAT</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Chat
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            RAM-only messaging rooms that vanish on close.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like talking with walkie-talkies in a soundproof room. As soon as you finish talking and close the door, every single word vanishes like smoke. No recording, no history, no trace.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthchat"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Chat</span>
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
                  Live Ephemeral Room • Peer-to-Peer Data Channel
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>Double Ratchet E2EE</span>
                <span>•</span>
                <span>Volatile RAM Only</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_chat.webp"
              alt="Stealth Chat application interface showing ephemeral peer-to-peer encrypted messaging room"
              title="Stealth Chat"
              subtitle="Live Ephemeral Room • Peer-to-Peer Data Channel & Volatile RAM Buffers"
              badge="Double Ratchet E2EE"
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
              <MessageSquare className="w-3.5 h-3.5 text-slate-700" />
              <span>Conversation Evanescence</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Corporate Messengers Fail —<br />And How Stealth Chat Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated permanent server chat archives, communication metadata logging, and retrospective key compromises.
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
                  <Link href="/stealthchat" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Chat</span>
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
              Stealth Chat FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how RAM-only peer-to-peer ephemeral chat works.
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
