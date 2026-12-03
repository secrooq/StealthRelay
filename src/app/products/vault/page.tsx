'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
  Database, 
  ShieldCheck, 
  ArrowRight, 
  Lock, 
  Cpu, 
  Layers, 
  CheckCircle2, 
  FileLock2, 
  ServerOff, 
  ShieldAlert, 
  Sparkles,
  KeyRound
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export default function StealthVaultProductPage() {
  const features = [
    {
      id: "shamir-sharding",
      title: "GF(2^8) Shamir 2-of-3 Cloud Sharding",
      problem: "Traditional cloud storage (AWS, Google, Microsoft) creates single points of failure. Providers can be coerced with secret subpoenas, suffer regional outages, or expose data to rogue employees.",
      solution: "Stealth Vault mathematically fragments every file into 3 polynomial shards using Shamir's Secret Sharing over GF(2^8) across independent clouds. Any 2 reconstruct the file; no single cloud can decrypt anything.",
      bullets: [
        "Cryptographic sharding across independent cloud providers",
        "Total resilience against single-cloud outages or account bans",
        "Zero single-entity subpoena risk—no single cloud holds a complete file"
      ],
      icon: Database,
      badge: "Multi-Cloud Sharding"
    },
    {
      id: "client-encryption",
      title: "Client-Side Zero-Knowledge Encryption",
      problem: "Cloud hosts retain server-side keys to parse documents for artificial intelligence training, metadata profiling, and regulatory compliance crawlers.",
      solution: "Every file is encrypted on your machine using AES-256-GCM before upload. Master keys are derived with Argon2id and never touch our servers or cloud shards.",
      bullets: [
        "Hardware-accelerated AES-256-GCM client-side encryption",
        "Blind-hashed filenames and directory trees conceal metadata",
        "Memory-hard Argon2id key derivation with biometric passkey unlocking"
      ],
      icon: Lock,
      badge: "Client-Side Isolation"
    },
    {
      id: "forensic-watermark",
      title: "Invisible Cryptographic Watermarking",
      problem: "When confidential executive plans, audits, or deal terms are shared, untraceable screenshots or document leaks can destroy competitive advantage with zero accountability.",
      solution: "Vault embeds invisible, mathematically encoded cryptographic provenance tokens directly into document pixels and vectors to forensic trace leak sources.",
      bullets: [
        "Imperceptible steganographic watermarking embedded at export",
        "Resilient against re-compression, cropping, and photo capture",
        "Verifiable proof of document provenance and access timestamps"
      ],
      icon: FileLock2,
      badge: "Leak Forensics"
    },
    {
      id: "post-quantum",
      title: "NIST FIPS 203 Post-Quantum Envelope",
      problem: "Nation-state adversaries are harvesting encrypted enterprise files today ('harvest-now, decrypt-later') to decrypt them once quantum supercomputers emerge.",
      solution: "Vault envelopes file keys using NIST FIPS 203 ML-KEM-768 lattice cryptography. Your company blueprints and contracts remain mathematically secure for decades.",
      bullets: [
        "NIST FIPS 203 ML-KEM-768 lattice-based key encapsulation",
        "Immune to quantum Shor's and Grover's algorithm cryptanalysis",
        "Future-proof archival protection for sensitive intellectual property"
      ],
      icon: Cpu,
      badge: "Post-Quantum Lattice"
    }
  ];

  const faqs = [
    {
      q: "How does 2-of-3 Shamir Cloud Sharding protect my files?",
      a: "When you upload a file, it is split into 3 mathematical shares and distributed across separate independent cloud providers. Any 2 shares can reconstruct the original file. If one cloud provider is offline, your file is immediately accessible from the other two. Crucially, a single compromised cloud provider only holds random mathematical polynomial noise."
    },
    {
      q: "Can cloud infrastructure hosts inspect my stored files?",
      a: "Never. Your files are encrypted on your device with AES-256-GCM before sharding even begins. Even underlying storage hosts only hold mathematical ciphertext shares without decryption keys."
    },
    {
      q: "What is an invisible forensic watermark and how does it prevent leaks?",
      a: "When you share a confidential document from Stealth Vault, an imperceptible cryptographic pattern is embedded into the document structure. If a recipient takes a screenshot or prints the document, our forensic decoder can prove precisely which user and session leaked the document."
    },
    {
      q: "What happens if I lose my device?",
      a: "Because Stealth Vault is zero-knowledge, we cannot reset your encryption key. However, when you set up your vault, you receive an armored multi-share recovery kit that allows you to restore your vault onto a new biometric device."
    },
    {
      q: "What file sizes and formats does Stealth Vault support?",
      a: "Stealth Vault supports all file formats, including documents, spreadsheets, encrypted disk archives, high-resolution media, and CAD models. Pro plans include 100GB of sharded capacity with zero egress fees."
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION (x.ai style) */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span>FOUNDATION SERVICE // MULTI-CLOUD SHARDED ZERO-KNOWLEDGE VAULT</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Vault
          </h1>

          {/* Exact One-Liner from Homepage - Strictly 1 Line */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Encrypted file locker split across independent clouds.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Lock your most confidential documents before they leave your device. Sharded across independent clouds with Shamir 2-of-3 mathematics so no single host can ever open, subpoena, or train AI on your files.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthvault"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Vault</span>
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
                <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Live Vault Locker • Multi-Cloud Shard Controller
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>GF(2^8) Shamir SSS</span>
                <span>•</span>
                <span>ML-KEM-768 Envelope</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_vault_clean.webp"
              alt="Stealth Vault application interface showing sharded encrypted files and storage allocation"
              title="Stealth Vault"
              subtitle="Live Vault Locker • Multi-Cloud Shard Controller & GF(2^8) Shamir SSS"
              badge="ML-KEM-768 Envelope"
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
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Mathematical Immunity Against Subpoenas</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              Why Centralized Storage Fails — And How Vault Fixes It
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed">
              We eliminated single-cloud vulnerability and server master keys through polynomial sharding and client cryptography.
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
                        <Icon className="w-6 h-6 text-indigo-400" />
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
                      href="/stealthvault"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                    >
                      <span>Open Vault</span>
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
              Stealth Vault FAQs
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              Clear, simple answers explaining how multi-cloud sharding protects your documents.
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
