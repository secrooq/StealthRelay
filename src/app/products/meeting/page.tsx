'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  Video, 
  ShieldCheck, 
  MicOff, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  BotOff,
  ChevronRight,
  ServerOff
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthMeetingProductPage() {
  const features = [
    {
      id: "p2p-webrtc-mesh",
      title: "Direct Peer-to-Peer WebRTC Mesh Video",
      problem: "Traditional video platforms (Zoom, Teams, Google Meet) route calls through cloud media relays, allowing provider personnel or subpoena orders to record streams.",
      solution: "Stealth Meeting streams encrypted audio and video directly between participants' browsers using a decentralized WebRTC mesh. There is zero middleman server.",
      bullets: [
        "Direct browser-to-browser media streaming with zero relays",
        "Sub-100ms ultra-low latency without centralized servers",
        "No server infrastructure capable of wiretapping calls"
      ],
      icon: Video,
      badge: "P2P WebRTC"
    },
    {
      id: "ai-bot-blocker",
      title: "Automated AI Bot & Transcription Blocker",
      problem: "AI meeting note-takers (Otter, Read.ai, Copilot) quietly join calls, record private conversations, and send transcripts to third-party databases.",
      solution: "Stealth Meeting requires WebAuthn cryptographic handshake authentication to join. Automated AI bots and scrapers are strictly rejected at the signaling gateway.",
      bullets: [
        "Cryptographic handshake rejects AI recorder bots",
        "Zero automated transcripts generated or cloud-saved",
        "Protects board discussions, executive strategy, and legal counsel"
      ],
      icon: BotOff,
      badge: "Anti-AI Bot"
    },
    {
      id: "insertable-streams",
      title: "Client-Side Media Encryption (Insertable Streams)",
      problem: "Standard WebRTC decrypts audio/video at selective forwarding units (SFUs), leaving packets vulnerable inside cloud datacenter memory.",
      solution: "We apply WebRTC Insertable Streams encryption directly on video and audio frames before transmission. Even packet routers cannot decode media frames.",
      bullets: [
        "Frame-level AES-GCM media packet encryption",
        "Hardware-accelerated client encoding and decoding",
        "Full protection against cloud relay compromises"
      ],
      icon: Lock,
      badge: "Frame Encryption"
    },
    {
      id: "disposable-tokens",
      title: "One-Time Ephemeral Room Tokens",
      problem: "Static meeting links invite zoom-bombing, unwanted corporate attendees, and continuous unauthorized eavesdropping.",
      solution: "Every meeting uses a single-use room token that auto-destructs the moment the call ends. Room keys cannot be reused or guessed.",
      bullets: [
        "Single-use cryptographic room initialization",
        "Instant room dissolution when participants disconnect",
        "Zero historical meeting logs or participant attendance lists"
      ],
      icon: ServerOff,
      badge: "Disposable Rooms"
    }
  ];

  const faqs = [
    {
      q: "How is Stealth Meeting different from Zoom or Google Meet?",
      a: "Zoom and Google Meet process video and audio through their centralized servers, where calls can be recorded, transcribed, or inspected. Stealth Meeting connects participants directly peer-to-peer using encrypted WebRTC with zero middleman servers."
    },
    {
      q: "Can AI transcription bots like Otter or Copilot record our call?",
      a: "No. Our signaling layer enforces strict cryptographic client authentication that prevents unauthorized automated bots or screen recorders from entering."
    },
    {
      q: "Do guests need to install software or register an account?",
      a: "No. Stealth Meeting runs natively in modern web browsers (Chrome, Firefox, Safari, Edge, Brave). Guests click your one-time link and join in seconds with zero downloads."
    },
    {
      q: "Is screen sharing encrypted as well?",
      a: "Yes. Screen sharing utilizes the exact same peer-to-peer WebRTC Insertable Streams encryption as video and audio."
    },
    {
      q: "What is the recommended participant count for Stealth Meeting?",
      a: "Stealth Meeting is architected as a peer-to-peer mesh optimized for executive huddles, board discussions, and 1-on-1s up to 8 active participants for absolute confidentiality."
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
            <span>COMMUNICATION // WEBRTC P2P ENCRYPTED VIDEO</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Meeting
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Direct peer-to-peer video calls with zero server recordings.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a secret telephone line connected straight between two houses. Nobody in the middle can listen in, no AI assistant is secretly taking notes, and no video recording is ever saved.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthmeeting"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Meeting</span>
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
                  Live Video Room • Peer-to-Peer Mesh Call
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>WebRTC Encrypted</span>
                <span>•</span>
                <span>Zero Cloud Recording</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_meeting_v3.webp"
              alt="Stealth Meeting live encrypted video call showing 3 participants and controls"
              title="Stealth Meeting"
              subtitle="Live Video Room • Peer-to-Peer Mesh Call & WebRTC Encryption"
              badge="WebRTC Encrypted"
              gallery={[
                {
                  src: '/screenshots/stealth_meeting_v3.webp',
                  alt: 'Stealth Meeting live multi-participant encrypted conference room',
                  label: 'Multi-Participant Call',
                },
                {
                  src: '/screenshots/stealth_meeting_hub_v3.webp',
                  alt: 'Stealth Meeting room launcher and Vault recordings hub',
                  label: 'Meeting Hub',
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
              <Video className="w-3.5 h-3.5 text-slate-700" />
              <span>Video Wiretap Immunity</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Corporate Video Calls Fail —<br />And How Stealth Meeting Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We eliminated cloud recording relays, AI transcription surveillance, and persistent meeting URL risks.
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
                  <Link href="/stealthmeeting" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Meeting</span>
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
              Stealth Meeting FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how direct peer-to-peer WebRTC video calls keep your meetings confidential.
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
