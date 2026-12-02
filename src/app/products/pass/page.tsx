'use client';

import Image from 'next/image';
import Link from 'next/link';
import { 
  KeyRound, 
  ShieldCheck, 
  Fingerprint, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  EyeOff, 
  Lock,
  Smartphone,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthPassProductPage() {
  const features = [
    {
      id: "fido2-passkey",
      title: "FIDO2 WebAuthn Biometric Derivation",
      problem: "Master passwords get stolen, keylogged, or cracked through brute-force GPU dictionaries when cloud password managers get breached.",
      solution: "Your biometric passkey derives an AES-256-GCM vault key inside your local hardware enclave (Secure Enclave / TPM). No password ever exists to be guessed or stolen.",
      bullets: [
        "Hardware-backed WebAuthn biometric passkey derivation",
        "Zero-knowledge architecture — master keys never leave local memory",
        "Immune to phishing, credential stuffing, and rainbow tables"
      ],
      icon: Fingerprint,
      badge: "Hardware Enclave"
    },
    {
      id: "totp-authenticator",
      title: "Hardware-Bound TOTP Authenticator",
      problem: "SMS 2FA and third-party authenticator apps leave recovery seeds exposed to SIM swap attacks, phishing relays, and backup compromises.",
      solution: "Stealth Pass generates time-based one-time passcodes (TOTP) inside RAM, binding seeds to your device hardware so tokens can never be cloned.",
      bullets: [
        "Cryptographically sealed 2FA seed protection",
        "Hardware-enforced single-device derivation",
        "Immediate volatile memory zeroization after token generation"
      ],
      icon: Smartphone,
      badge: "Air-Gapped 2FA"
    },
    {
      id: "blind-indexing",
      title: "Blind-Indexed Credential Storage",
      problem: "Traditional cloud password managers store domain names and usernames in plaintext, allowing attackers to map all your financial and crypto accounts.",
      solution: "Stealth Pass hashes domain URLs with HMAC-SHA256 client-side. The server stores only cryptographic hashes and cannot determine which websites you use.",
      bullets: [
        "Blind HMAC domain and account name masking",
        "Zero service profiling — server cannot identify stored accounts",
        "Client-side search without server-side decryption"
      ],
      icon: EyeOff,
      badge: "Zero-Profiling"
    },
    {
      id: "clipboard-guard",
      title: "Zero-Knowledge Clipboard Auto-Purge",
      problem: "Background clipboard sniffers and malicious desktop scripts steal copied passwords and credit card credentials in transit.",
      solution: "Stealth Pass automatically flushes sensitive credentials from system memory and the OS clipboard buffer after 30 seconds with active zeroization.",
      bullets: [
        "Automated 30-second clipboard purge & memory wiping",
        "Protected memory buffers resistant to cold-boot extraction",
        "Supports credit cards, secure notes, and cryptocurrency seeds"
      ],
      icon: Lock,
      badge: "Memory Guard"
    }
  ];

  const faqs = [
    {
      q: "What happens if I lose my biometric device?",
      a: "When you initialize Stealth Pass, you receive a cryptographic 24-word armored recovery kit. This allows you to reconstruct your vault on a new biometric device with zero dependency on our servers."
    },
    {
      q: "Can StealthRelay see which websites or passwords I store?",
      a: "Never. All domain names, usernames, passwords, and 2FA secrets are encrypted on your computer with AES-256-GCM before synchronization. Even our database administrators see only random cryptographic hashes."
    },
    {
      q: "Does Stealth Pass support auto-fill on mobile and desktop?",
      a: "Yes. Stealth Pass integrates natively with WebAuthn and system passkey protocols, providing seamless one-tap autofill across iOS, Android, macOS, Windows, and Linux."
    },
    {
      q: "Is my biometric data (fingerprint or face) sent to your servers?",
      a: "No. Biometric data is strictly evaluated by your phone or computer's onboard Secure Enclave / TPM chip. Stealth Pass only receives a cryptographic signature proving your identity."
    },
    {
      q: "Can I export my passwords if I ever want to migrate?",
      a: "Yes. You have full sovereignty over your credentials. You can export your vault at any time to an encrypted JSON backup or standard unencrypted CSV."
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
            <span>FOUNDATION SERVICE // BIOMETRIC CREDENTIAL ENCLAVE</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Pass
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Biometric password safe with hardware-bound keys.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Think of it like a vault that only your face or fingerprint can open. Your passwords, 2FA codes, and card numbers never leave your device unencrypted. Even if hackers break into our servers, they find only random gibberish.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthpass"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Pass</span>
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
                  Live Passkey Safe • Biometric Hardware Enclave
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>WebAuthn Bound</span>
                <span>•</span>
                <span>AES-256-GCM Zero-Knowledge</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_pass.webp"
              alt="Stealth Pass application interface showing biometric credential manager"
              title="Stealth Pass"
              subtitle="Live Passkey Safe • Biometric Hardware Enclave & WebAuthn Derivation"
              badge="WebAuthn Bound"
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
              <span>Mathematical Credential Immunity</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Master Passwords Fail —<br />And How Stealth Pass Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We replaced vulnerable master passwords and centralized credential databases with biometric hardware enclave keys.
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
                  <Link href="/stealthpass" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Open Pass</span>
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
              Stealth Pass FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how biometric hardware enclaves secure your logins.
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
