'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Shield,
  Database,
  Lock,
  Layers,
  Smartphone,
  Search,
  ArrowRight,
  Terminal,
  Activity,
} from 'lucide-react';
import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';

const DOC_SECTIONS = [
  { id: 'overview', title: 'Zero-Knowledge Model', badge: 'Core' },
  { id: 'user-auth', title: 'Signup, Login & Recovery', badge: 'Passkey' },
  { id: 'cryptography', title: 'Cryptography & PQC', badge: 'FIPS 203' },
  { id: 'vault-storage', title: 'Unified Vault Storage', badge: 'Storage' },
  { id: 'products-16', title: 'Application Reference', badge: 'Full Suite' },
  { id: 'workspaces-tiers', title: 'Workspaces, RBAC & Plans', badge: 'Billing' },
  { id: 'mobile-pwa', title: 'Mobile & PWA Native App', badge: 'iOS / Android' },
];

export default function DocsPortalClient() {
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState('overview');

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_16_SOVEREIGN_PRODUCTS;
    return ALL_16_SOVEREIGN_PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q)
    );
  }, [query]);

  const jumpTo = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111]">
      {/* Docs Header */}
      <section className="bg-white border-b border-[#E5E7EB] pt-10 pb-10 sm:pt-14 sm:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-bold uppercase tracking-wider mb-3">
                <BookOpen className="w-3.5 h-3.5 text-[#111111]" />
                <span>Full Site Documentation • Sovereign Worksuite</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111]">
                StealthRelay Documentation
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                Complete technical guide to our zero-knowledge cryptography, unified multi-region encrypted vault fabric, multi-workspace RBAC, integrated encrypted applications, and mobile PWA setup.
              </p>
            </div>

            <div className="w-full lg:w-96">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search docs or filter products..."
                  aria-label="Search documentation"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E5E2D9] bg-[#FAF8F5] focus:bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] transition"
                />
              </div>
            </div>
          </div>

          {/* Mobile Horizontal Topic Switcher */}
          <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pt-6 pb-1">
            {DOC_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpTo(sec.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold whitespace-nowrap border transition cursor-pointer ${
                  activeSection === sec.id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#FAF8F5] text-slate-700 border-[#E5E2D9]'
                }`}
              >
                {sec.title}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col lg:flex-row gap-10">
        {/* Sticky Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-24 space-y-6">
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 mb-3 px-2">
                Documentation Sections
              </p>
              <nav className="space-y-1">
                {DOC_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                      activeSection === sec.id
                        ? 'bg-[#111111] text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-[#FAF8F5] hover:text-black'
                    }`}
                  >
                    <span>{sec.title}</span>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                        activeSection === sec.id
                          ? 'bg-neutral-800 text-neutral-300'
                          : 'bg-[#FAF8F5] border border-[#E5E2D9] text-slate-500'
                      }`}
                    >
                      {sec.badge}
                    </span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Live Edge Telemetry</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Inspect real-time sovereign edge routing, metadata ledger latency, and encrypted vault availability.
              </p>
              <Link
                href="/status"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#111111] hover:underline"
              >
                <span>Open System Status</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Documentation Sections */}
        <div className="flex-1 min-w-0 space-y-14">
          {/* 1. Zero-Knowledge Model */}
          <section id="overview" className="scroll-mt-24 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-emerald-700 uppercase tracking-wider">
              <Shield className="w-4 h-4" />
              <span>01 // Architecture Overview</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              Strict Zero-Knowledge Isolation Model
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every StealthRelay module executes encryption, search indexing (blind HMAC hashes), and EXIF/PDF metadata sanitization completely inside browser RAM using W3C WebCryptography before transmitting sealed ciphertext over TLS. Servers store only encrypted payloads and wrapped Data Encryption Keys (DEKs), making plaintext access mathematically impossible for hosting infrastructure or AI crawlers.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[
                { label: 'Master Key Derivation', value: 'Argon2id + 12-Word Seed' },
                { label: 'Symmetric Payload Cipher', value: 'AES-256-GCM (256-bit)' },
                { label: 'Metadata Protection', value: 'In-RAM Canvas & Byte Bleach' },
              ].map((stat) => (
                <div key={stat.label} className="p-4 rounded-2xl bg-white border border-[#E5E2D9]">
                  <div className="text-[10px] font-mono uppercase text-slate-500 font-semibold">
                    {stat.label}
                  </div>
                  <div className="text-sm font-bold text-[#111111] mt-1">{stat.value}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Passwordless Signup, Login & Recovery */}
          <section id="user-auth" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-emerald-700 uppercase tracking-wider">
              <Lock className="w-4 h-4" />
              <span>02 // Passwordless Hard Authentication Guide</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              How to Create an Account, Sign In &amp; Recover Access
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              StealthRelay uses <strong>Passwordless Hard Authentication</strong> powered by FIDO2 / WebAuthn Passkeys. There is never a password stored on our servers that can be phished, leaked, or brute-forced. Your biometric or hardware private key never leaves your device.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white border border-[#E5E2D9] space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-emerald-700">New Workspace (Path A) • /register</div>
                <h3 className="text-base font-bold text-[#111111]">1. 4-Screen Workspace Creation</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Create your encrypted workspace once at <Link href="/register" className="font-semibold text-[#111111] underline">/register</Link> — or join a teammate&apos;s workspace via an invite link (<code className="font-mono text-[11px]">/register?invite=...</code>, Path B).
                </p>
                <ol className="text-xs text-slate-700 space-y-1.5 list-decimal pl-4">
                  <li><strong>Screen 1 — Identity:</strong> Enter your account email (identifier only, never a password) and complete Cloudflare Turnstile.</li>
                  <li><strong>Screen 2 — Workspace &amp; Security Tier:</strong> Choose your workspace name, permanent URL (<code className="font-mono text-[11px]">stealthrelay.com/w/&lt;slug&gt;</code>), plan (Free, Starter, Pro, or Elite), and Security Tier (Standard, Secure, or Sovereign). Paid plans reserve your slug for 24h in pending payment until Stripe confirms checkout.</li>
                  <li><strong>Screen 3 — Passkey #1:</strong> Enroll your primary FIDO2 / WebAuthn passkey using Windows Hello PIN, Touch ID, Face ID, a USB Security Key, or your phone via QR.</li>
                  <li><strong>Screen 4 — 12-Word Seed &amp; Backup Email:</strong> Write down your 12-word recovery seed offline, verify 3 random words, confirm your Backup Email via 6-digit OTP, and set your RAM-only Unlock / Vault PIN (mandatory for Secure &amp; Sovereign; optional for Standard).</li>
                </ol>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-[#E5E2D9] space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-[#111111]">Everyday Access • /login</div>
                <h3 className="text-base font-bold text-[#111111]">2. Passkey-Only Sign In, Lock &amp; Recovery</h3>
                <ol className="text-xs text-slate-700 space-y-1.5 list-decimal pl-4">
                  <li><strong>Trusted Device:</strong> Open <Link href="/login" className="font-semibold text-[#111111] underline">/login</Link>, enter your email, and verify your Passkey (Windows Hello PIN, Touch ID, Face ID, or USB Key) to enter immediately.</li>
                  <li><strong>New / Unrecognized Device:</strong> Requires <strong>both</strong> your Passkey <strong>and</strong> a 6-digit Backup Email OTP, and immediately alerts your previously trusted devices.</li>
                  <li><strong>Session Lock &amp; Unlock PIN:</strong> You can lock your session anytime to zeroize RAM keys. If an Unlock PIN is set, Standard/Secure unlock with PIN and Sovereign unlocks with PIN + Passkey. If no PIN is set (Standard), unlocking re-verifies your Passkey.</li>
                  <li><strong>Lost All Devices? Recover (Seed + OTP):</strong> Recovery always requires <strong>both</strong> your 12-Word Seed <strong>and</strong> Backup Email OTP together, starting a <strong>48-hour anti-theft hold</strong> that you can cancel anytime from a trusted device in Settings. Without your 12-Word Seed, encrypted data is unrecoverable by design.</li>
                </ol>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1">
                <div className="text-[11px] font-mono font-bold uppercase text-slate-500">Tier 1 · Standard</div>
                <div className="text-xs font-bold text-[#111111]">Passkey + Optional Unlock PIN</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Fast zero-knowledge protection for individuals. Lock anytime; unlock via PIN or Passkey.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1">
                <div className="text-[11px] font-mono font-bold uppercase text-emerald-700">Tier 2 · Secure</div>
                <div className="text-xs font-bold text-[#111111]">Passkey + 2nd Factor + Vault PIN</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Enforces a second factor (2nd Passkey, Hardware Key, or TOTP Authenticator) plus mandatory RAM-only Vault PIN.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1">
                <div className="text-[11px] font-mono font-bold uppercase text-[#111111]">Tier 3 · Sovereign</div>
                <div className="text-xs font-bold text-[#111111]">Hardware Key + PIN + Passkey Unlock</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Maximum protection: unlocks require Vault PIN + Passkey together, with co-owner recovery workflow approval and automatic background key rotation on role changes.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] text-xs text-slate-700 space-y-1.5">
              <div className="font-bold text-[#111111]">Zero-Trace Guarantee (Passkey-Only Sign-In)</div>
              <p className="leading-relaxed">
                <strong>StealthRelay does not use Google / GitHub login by design. Sign-in is Passkey-only.</strong> Standalone email-OTP sign-in is also permanently disabled across StealthRelay so an email compromise can never take over your vault. Inside your workspace, documents and keys stay encrypted in client-side RAM (ML-KEM-768 + AES-256-GCM)—meaning no server or operator can ever decrypt your files.
              </p>
            </div>
          </section>

          {/* 3. Cryptography */}
          <section id="cryptography" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#111111] uppercase tracking-wider">
              <Lock className="w-4 h-4" />
              <span>03 // Post-Quantum &amp; Shamir Cryptography</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              NIST FIPS 203 ML-KEM &amp; GF(2^8) Shamir Threshold Sharing
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white border border-[#E5E2D9] space-y-2">
                <h3 className="text-sm font-bold text-[#111111]">NIST FIPS 203 ML-KEM-768 / 1024</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Session keys and cross-user shared workspace envelopes are encapsulated with lattice-based post-quantum cryptography paired with hybrid ECDH P-256 to eliminate harvest-now-decrypt-later attacks.
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white border border-[#E5E2D9] space-y-2">
                <h3 className="text-sm font-bold text-[#111111]">GF(2^8) 2-of-3 Shamir Secret Sharing</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Root vault keys are split over Galois Field GF(2^8) using Rijndael irreducible polynomial 0x11B into 3 independent shares. No single node or shard holds reconstructable key material.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Unified Storage */}
          <section id="vault-storage" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-emerald-700 uppercase tracking-wider">
              <Database className="w-4 h-4" />
              <span>03 // Unified Encrypted Storage Fabric</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              Combined Stealth Vault Storage Engine
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every StealthRelay product draws from one combined workspace Stealth Vault quota—so users never hit arbitrary per-app limits and only upgrade when collective storage runs low.
            </p>
            <div className="bg-[#111111] text-white rounded-2xl p-5 font-mono text-xs space-y-2 overflow-x-auto">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Terminal className="w-4 h-4" />
                <span>Intelligent Encrypted Chunk Routing</span>
              </div>
              <p className="text-neutral-300">• Objects &lt; 50 MB (Docs, Notes, Passwords, Aliases, Assets) → Low-Latency Edge Hot Vault Tier</p>
              <p className="text-neutral-300">• Objects ≥ 50 MB (Encrypted Archives, Recordings, 8 MB Chunked Uploads) → Immutable Cold Archival Tier</p>
              <p className="text-neutral-400">• Binary Lossless Metadata Scrubber executes in local RAM prior to AES-256-GCM encryption</p>
            </div>
          </section>

          {/* 4. Products Reference */}
          <section id="products-16" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#111111] uppercase tracking-wider">
                  <Layers className="w-4 h-4" />
                  <span>04 // Application Suite</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111] mt-1">
                  Integrated Encrypted Applications
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500">
                Showing {filteredProducts.length} module{filteredProducts.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-[#E5E2D9] rounded-2xl p-5 flex flex-col justify-between gap-3 hover:border-[#111111] transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="text-sm font-extrabold text-[#111111]">{p.title}</h3>
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] font-mono text-[10px] font-bold text-slate-700">
                        {p.categoryLabel} • {p.badge}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 mb-1">{p.tagline}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{p.desc}</p>
                    <p className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-200/70 rounded-lg px-2.5 py-1.5 mt-2 leading-relaxed">
                      <strong>Quick Start:</strong> Open <code className="font-mono">{p.href}</code> inside your active workspace — all content is encrypted locally in browser RAM before syncing to your unified Stealth Vault pool.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#F0EEE6] flex items-center justify-between text-xs">
                    <Link href={p.productHref} className="font-semibold text-slate-700 hover:text-black hover:underline">
                      Product Spec
                    </Link>
                    <Link href={p.href} className="inline-flex items-center gap-1 font-bold text-[#111111] hover:underline">
                      <span>Launch {p.title}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Workspaces & Plans */}
          <section id="workspaces-tiers" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              Workspaces, Multi-Tenant Users &amp; Combined Tiers
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every plan unlocks our full encrypted product suite cleanly—differing solely by workspaces, team seats per workspace, and combined Stealth Vault storage:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { tier: 'Free', price: '$0', detail: '1 workspace • 1 user/ws • 2 GB combined vault' },
                { tier: 'Starter', price: '$15/seat/mo yr ($19/mo)', detail: '3 workspaces per seat • 5 users/ws • 100 GB combined vault per seat' },
                { tier: 'Pro', price: '$41/seat/mo yr ($49/mo)', detail: '5 workspaces per seat • 10 users/ws • 500 GB combined vault per seat' },
                { tier: 'Enterprise', price: '$79/seat/mo yr ($99/mo)', detail: '10 workspaces per seat • 30 users/ws • 3 TB combined vault per seat' },
              ].map((t) => (
                <div key={t.tier} className="p-4 rounded-2xl bg-white border border-[#E5E2D9] space-y-1.5">
                  <div className="font-mono text-xs font-bold uppercase text-emerald-700">{t.tier}</div>
                  <div className="text-base font-extrabold text-[#111111]">{t.price}</div>
                  <p className="text-xs text-slate-600">{t.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 6. Mobile & PWA */}
          <section id="mobile-pwa" className="scroll-mt-24 pt-10 border-t border-[#E5E7EB] space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#111111] uppercase tracking-wider">
              <Smartphone className="w-4 h-4" />
              <span>06 // Mobile &amp; Native PWA Experience</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              Installable Standalone PWA on iOS &amp; Android
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Open <code className="px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E5E2D9] text-xs">/overview</code> on Chrome (Android/Desktop) or Safari (iOS) and choose <strong>Add to Home Screen</strong> or click <strong>Install App</strong> inside the mobile workspace launcher. The standalone app shell gives instant 1-tap switching across your workspace applications, live workspace switching, and biometric lock controls while keeping sensitive keys exclusively inside local session RAM.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="px-5 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition"
              >
                Try for free
              </Link>
              <Link
                href="/pricing"
                className="px-5 py-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#111111] transition"
              >
                View Pricing Plans
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
