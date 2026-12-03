'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Shield, 
  Lock, 
  Cpu, 
  Flame, 
  Layers, 
  ArrowRight, 
  CheckCircle2, 
  Mail, 
  Building2, 
  Scale, 
  MapPin, 
  ChevronDown, 
  ChevronUp, 
  Sparkles,
  ServerOff,
  ShieldCheck,
  Terminal
} from 'lucide-react';
import ProtectedEmail from '@/components/ProtectedEmail';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';

export default function AboutPage() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const pillars = [
    {
      id: "zero-knowledge",
      number: "01",
      title: "Radical Zero-Knowledge Isolation",
      subtitle: "The server never sees the plaintext, the master key, or the derivation salt.",
      description: "Standard cloud suites encrypt data on their servers and retain access keys. StealthRelay flips this paradigm: 100% of cryptographic derivations and payload encryptions execute inside your local browser sandbox via W3C Web Cryptography API before transmission.",
      points: [
        "Hardware-accelerated AES-256-GCM client-side encryption",
        "Memory-hard Argon2id key derivation with biometric passkeys",
        "Deterministic mathematical guarantees against server-side inspection"
      ],
      icon: Lock,
      badge: "Cryptographic Mandate"
    },
    {
      id: "ai-immunity",
      number: "02",
      title: "Absolute AI Model Immunity",
      subtitle: "Your proprietary intelligence is never ingested, tokenized, or trained upon.",
      description: "Big Tech companies quietly leverage enterprise documents, emails, and meetings to train foundation models. StealthRelay guarantees complete immunity: our infrastructure is cryptographically blind to your contents. There is zero LLM ingestion, zero telemetry harvesting, and zero training pipelines.",
      points: [
        "Mathematical immunity: unreadable ciphertext cannot train neural networks",
        "No telemetry or telemetry-backed generative assistant integrations",
        "Legally binding corporate terms guaranteeing zero commercial data reuse"
      ],
      icon: ServerOff,
      badge: "AI Defense"
    },
    {
      id: "volatile-ephemerality",
      number: "03",
      title: "Volatile Ephemerality & Memory Bleaching",
      subtitle: "When you close a session or burn a secret, it vanishes without forensic residue.",
      description: "Digital data rarely dies in typical clouds; it lingers across automated snapshots, cold storage backups, and analytics logs. StealthRelay implements volatile RAM execution: one-time links burn upon initial open, and EXIF metadata is bleached in canvas memory before leaving your device.",
      points: [
        "EXIF/IPTC/XMP photo metadata bleached in volatile canvas memory",
        "Burn-after-reading secret links permanently destroyed upon download",
        "Ephemeral ingress isolates running in stateless serverless RAM"
      ],
      icon: Flame,
      badge: "Zero-Trace"
    },
    {
      id: "cloud-dispersion",
      number: "04",
      title: "Shamir Threshold Multi-Cloud Dispersion",
      subtitle: "No single cloud monopoly holds your data or can be compelled to seize it.",
      description: "Concentrating files inside a single cloud provider creates catastrophic subpoena and outage risk. StealthRelay leverages Shamir's Secret Sharing over Galois Field GF(2^8) to fragment keys and files across independent cloud infrastructures. Any single cloud holds only mathematical polynomial noise.",
      points: [
        "GF(2^8) polynomial secret sharing across disparate providers",
        "Zero single-entity subpoena exposure or account ban risk",
        "Resilient multi-cloud reconstruction even during regional outages"
      ],
      icon: Layers,
      badge: "Dispersion"
    }
  ];

  const techSpecs = [
    {
      category: "Symmetric Encryption",
      tech: "AES-256-GCM (Authenticated)",
      detail: "Authenticated cipher with Galois/Counter Mode providing 128-bit authentication tags and sub-millisecond hardware acceleration on modern CPU instructions."
    },
    {
      category: "Post-Quantum Cryptography",
      tech: "NIST FIPS 203 ML-KEM-768",
      detail: "Lattice-based Module-Lattice Key Encapsulation Mechanism engineered to resist decryption attacks from future cryptanalytically relevant quantum computers."
    },
    {
      category: "Key Derivation Function",
      tech: "Argon2id (m=64MB, t=3, p=1)",
      detail: "Memory-hard password hashing and derivation protocol executed inside Web Workers, providing maximal resistance against GPU and ASIC brute-force cracking."
    },
    {
      category: "Metadata Sterilization",
      tech: "In-Browser HTML5 Canvas Bleaching",
      detail: "Client-side image rasterization stripping all EXIF, XMP, and IPTC metadata tags in local memory prior to cryptographic payload bundling."
    },
    {
      category: "Secret Sharing Algorithm",
      tech: "Shamir SSS over GF(2^8) Polynomials",
      detail: "Mathematical threshold secret reconstruction allowing split key shards to be distributed across isolated cloud enclaves without any single server possessing the key."
    },
    {
      category: "Edge Transit Infrastructure",
      tech: "Stateless Zero-Log Edge Isolates",
      detail: "Ephemeral edge compute executing email alias routing and SRS rewrites in sub-10ms volatile memory without persistent storage writes."
    }
  ];

  const faqs = [
    {
      q: "Who owns and operates StealthRelay?",
      a: "StealthRelay is developed, owned, and operated exclusively by Secrooq Ltd., a private limited company incorporated and registered in England and Wales under UK company law. Our registered corporate address is 128 City Road, London, UK."
    },
    {
      q: "How can I mathematically verify that StealthRelay cannot read my confidential data?",
      a: "Our cryptographic operations execute client-side via the W3C Web Cryptography API before any network transit occurs. You can open your browser Developer Tools (Network Tab) to inspect outbound requests: every file payload, note, password, and message body transmitted to our ingress proxy is high-entropy AES-256-GCM ciphertext. The encryption key never leaves your local memory."
    },
    {
      q: "What happens if Secrooq Ltd. receives a subpoena or government warrant?",
      a: "Because our system is built on an uncompromising zero-knowledge architecture, we do not hold the cryptographic master keys to user workspaces. Even if served with a valid court order under UK or international law, we can only provide encrypted binary blobs and transient routing logs. We are mathematically incapable of decrypting customer data."
    },
    {
      q: "How does StealthRelay guarantee my data will never be used to train AI models?",
      a: "Unlike mainstream productivity suites that reserve the right to ingest user content for model enhancement and synthetic learning, StealthRelay Terms of Service and technical architecture explicitly bar any AI training, LLM parsing, or telemetry harvesting. Your data is encrypted with client-held keys that AI algorithms cannot parse."
    },
    {
      q: "How does your 14-day 100% money-back guarantee work?",
      a: "Every first-time subscription to a paid workspace tier (Starter, Pro, or Elite Organization) is backed by an unconditional 14-day 100% satisfaction guarantee. If StealthRelay does not satisfy your operational requirements, cancel via the Billing Portal or contact our desk within 14 days for a prompt, complete refund to your original payment card."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white font-sans">
      
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          
          {/* Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>NO AI // NO LOGS // RADICAL ZERO-KNOWLEDGE // UK JURISDICTION</span>
          </div>

          {/* Main Title - 2 Centered Lines, Unified #111111 Color */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4 text-center">
            <span className="block">We Built The Workspace</span>
            <span className="block mt-1 sm:mt-2 text-2xl sm:text-4xl md:text-5xl font-bold text-[#111111]">We Needed For Secrets</span>
          </h1>

          {/* Sub-Tagline */}
          <p className="text-xl sm:text-2xl font-extrabold text-[#111111] tracking-tight mb-4 max-w-4xl mx-auto">
            &ldquo;Zero Plaintext. Zero AI Ingestion. Mathematical Privacy.&rdquo;
          </p>

          {/* Broader Explanation */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Founded by security engineers, cryptographers, and privacy defenders who refused to accept a world where cloud monopolies scan your files, AI crawlers ingest your trade secrets, and data brokers trade your executive communications.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-12">
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#111111] hover:bg-black text-white font-medium text-sm transition shadow-sm cursor-pointer"
            >
              <span>Explore Sovereign Plans</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm border border-[#E5E7EB] transition shadow-2xs cursor-pointer"
            >
              <Mail className="w-4 h-4 text-slate-500" />
              <span>Contact Enterprise Desk</span>
            </Link>
          </div>

          {/* Key Metrics Strip - Unified Numbers & Colors */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto pt-6 border-t border-[#F3F4F6] text-left">
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC]">
              <div className="text-2xl sm:text-3xl font-black text-[#111111] font-mono">0 Bytes</div>
              <div className="text-xs text-slate-600 font-medium mt-1">Plaintext Stored on Servers</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC]">
              <div className="text-2xl sm:text-3xl font-black text-[#111111] font-mono">100%</div>
              <div className="text-xs text-slate-600 font-medium mt-1">Client-Side Key Sovereignty</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC]">
              <div className="text-2xl sm:text-3xl font-black text-[#111111] font-mono">FIPS 203</div>
              <div className="text-xs text-slate-600 font-medium mt-1">NIST Post-Quantum ML-KEM</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC]">
              <div className="text-2xl sm:text-3xl font-black text-[#111111] font-mono">UK Law</div>
              <div className="text-xs text-slate-600 font-medium mt-1">Secrooq Ltd. (London, UK)</div>
            </div>
          </div>

        </div>
      </section>

      {/* 2. THE 4 PILLARS OF DIGITAL IMMUNITY */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FAF8F5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs font-semibold uppercase tracking-wider mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Core Operational Mandates</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
              The Four Non-Negotiable Pillars
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              We did not build StealthRelay by compromising on cloud conveniences. We built it upon four foundational axioms that make privacy mathematically enforceable.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div 
                  key={pillar.id}
                  className="p-8 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-2xl font-black text-slate-400">
                        {pillar.number}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-mono font-semibold">
                        <Icon className="w-3 h-3 text-emerald-600" />
                        {pillar.badge}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-[#111111] tracking-tight">
                      {pillar.title}
                    </h3>
                    <p className="text-xs font-mono font-semibold text-slate-500">
                      {pillar.subtitle}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {pillar.description}
                    </p>

                    <ul className="space-y-2 pt-2 border-t border-[#F3F4F6]">
                      {pillar.points.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. CRYPTOGRAPHIC PROWESS & TECHNICAL ARCHITECTURE */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-mono text-xs font-semibold uppercase tracking-wider mb-4">
              <Cpu className="w-3.5 h-3.5 text-slate-600" />
              <span>Deep Technical Standard</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
              Cryptographic Engineering Stack
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              We do not ask you to trust our word. We provide deterministic algorithms, open standards, and verified protocols that prove security down to the CPU instruction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {techSpecs.map((spec, idx) => (
              <div 
                key={idx}
                className="p-6 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-1">
                    {spec.category}
                  </div>
                  <div className="text-base font-bold text-[#111111] font-mono">
                    {spec.tech}
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {spec.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 rounded-2xl bg-slate-900 text-white border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
                <Terminal className="w-4 h-4" />
                <span>Open Verification &amp; Security Audits</span>
              </div>
              <p className="text-xs text-slate-300">
                Interested in auditing our client-side cryptography or running a penetration test under our Vulnerability Disclosure Policy?
              </p>
            </div>
            <Link
              href="/legal"
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-mono text-xs font-semibold whitespace-nowrap transition"
            >
              Read Legal &amp; Audit Docs
            </Link>
          </div>
        </div>
      </section>

      {/* 4. CORPORATE SOVEREIGNTY & UK JURISDICTION (Secrooq Ltd.) */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FAF8F5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-xs font-semibold uppercase tracking-wider mb-4">
              <Scale className="w-3.5 h-3.5 text-emerald-600" />
              <span>Corporate Identity &amp; Governance</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
              Secrooq Ltd. — Incorporated in England &amp; Wales
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Legal structure dictates jurisdiction. StealthRelay is governed exclusively under the substantive laws of England and Wales, insulating users from extraterritorial cloud seizure orders.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Registered Entity Box */}
            <div className="p-6 rounded-2xl bg-white border border-[#E5E7EB] space-y-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                <Building2 className="w-4 h-4 text-emerald-700" />
                Official Corporate Registry
              </div>
              <div className="font-mono text-xs space-y-2 text-slate-600">
                <div><strong className="text-[#111111]">Legal Entity:</strong> Secrooq Ltd.</div>
                <div><strong className="text-[#111111]">Company Status:</strong> Private Limited Company</div>
                <div><strong className="text-[#111111]">Jurisdiction:</strong> England and Wales (United Kingdom)</div>
                <div className="flex items-start gap-1.5 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span><strong className="text-[#111111]">Registered Office:</strong> 128 City Road, London, UK</span>
                </div>
              </div>
            </div>

            {/* Subpoena Immunity Box */}
            <div className="p-6 rounded-2xl bg-white border border-[#E5E7EB] space-y-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                <Shield className="w-4 h-4 text-emerald-700" />
                Mathematical Subpoena Immunity
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                We believe that the best defense against unlawful government surveillance is physical and algorithmic incapacity. Because Secrooq Ltd. never receives your client-derived decryption keys, no subpoena, national security letter, or legal discovery demand can compel us to provide plaintext files or unmasked identities.
              </p>
              <div className="text-[11px] font-mono text-slate-600 font-semibold">
                &bull; Warrant Canary Active: Zero Secret Backdoors
              </div>
            </div>

            {/* Protected Contact Channels */}
            <div className="p-6 rounded-2xl bg-white border border-[#E5E7EB] space-y-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                <Lock className="w-4 h-4 text-emerald-700" />
                Anti-Scraping Protected Desks
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                To protect our corporate communication channels from automated scrapers and malicious crawlers, our direct email addresses are protected:
              </p>
              <div className="space-y-2.5 pt-1">
                <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-600 font-semibold">Secrooq DPO Desk:</span>
                  <ProtectedEmail type="secrooq" label="DPO Office" />
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-600 font-semibold">Commercial &amp; DMCA:</span>
                  <ProtectedEmail type="stealthrelay" label="Commercial Desk" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ SECTION */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-mono text-xs font-semibold uppercase tracking-wider mb-4">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Frequently Asked Questions</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
              Everything You Need to Know
            </h2>
            <p className="text-base text-slate-600">
              Clear, transparent answers to questions regarding our architecture, company independence, and zero-knowledge guarantees.
            </p>
          </div>

          {/* Accordion */}
          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div 
                  key={index}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#FAF8F5] overflow-hidden transition-all duration-200"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(index)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-[#111111] hover:text-black cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <span className="p-1 rounded-lg bg-white border border-[#E5E7EB] text-slate-500 shrink-0">
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-[#F3F4F6] bg-white">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SOVEREIGN NEWSLETTER & SECURITY BULLETINS (x.ai style matching Homepage) */}
      <SovereignNewsletterBanner
        category="POST-QUANTUM INTEL // ZERO TRACKING"
        title="Subscribe to Security Bulletins"
        description="Receive zero-day vulnerability disclosures, post-quantum cryptography advisories, and sovereign workspace releases. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: "/pricing", label: "Explore Pricing & Plans" }}
      />

    </div>
  );
}
