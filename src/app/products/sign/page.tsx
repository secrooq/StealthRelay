import Link from 'next/link';
import { 
  PenTool, 
  ShieldCheck, 
  FileCheck2, 
  Cpu, 
  ArrowRight, 
  CheckCircle2, 
  Lock, 
  Building2, 
  ChevronRight, 
  Coins, 
  KeyRound, 
  Layers, 
  QrCode, 
  FileText, 
  Sparkles,
  ExternalLink,
  CreditCard
} from 'lucide-react';
import SovereignNewsletterBanner from '@/components/SovereignNewsletterBanner';
import ExpandableProductImage from '@/components/ExpandableProductImage';

export const metadata = {
  title: 'Stealth Sign — Sovereign e-Signature & Zero-Fee Bitcoin Timestamping',
  description: 'Cryptographic digital signature engine under Stealth CRM. Drag-and-drop signing fields, OpenTimestamps Bitcoin Merkle proof, custom company branding, offline PIN authentication, and FDA 21 CFR Part 11 audit trails.',
};

export default function StealthSignProductPage() {
  const features = [
    {
      id: "browser-esign-engine",
      title: "In-Browser e-Sign Engine & Drag-and-Drop Fields",
      problem: "Traditional e-sign platforms (DocuSign, Adobe Sign) upload and inspect confidential commercial agreements, sales contracts, and NDA drafts in plaintext on multi-tenant cloud servers.",
      solution: "Stealth Sign processes all PDF, DOC, and rich contract documents inside your browser's private sandbox. Place signature, initials, date, and text fields interactively with zero plaintext server telemetry.",
      bullets: [
        "Interactive drag-and-drop signature, initials, date, and name field placement",
        "Built-in Rich Document Writer for instant contract drafting and markdown styling",
        "Client-side PDF rendering with zero server inspection of contract terms"
      ],
      icon: PenTool,
      badge: "In-Browser e-Sign"
    },
    {
      id: "blockchain-timestamping",
      title: "Zero-Fee Bitcoin Timestamping (OpenTimestamps)",
      problem: "Centralized Certificate Authorities (CAs) charge recurring validation subscriptions and can revoke timestamps if the provider dissolves or changes pricing.",
      solution: "Every executed envelope is cryptographically hashed with SHA-256 and aggregated into an OpenTimestamps Merkle tree anchored directly into the Bitcoin blockchain with zero gas or mining fees.",
      bullets: [
        "Provable, tamper-evident existence proof anchored into Bitcoin blocks",
        "Zero gas fees: aggregated into public calendar Merkle trees automatically",
        "Downloadable .ots proof files verifiable independently forever via ots CLI"
      ],
      icon: Coins,
      badge: "Zero-Fee Blockchain"
    },
    {
      id: "identity-offline-pin",
      title: "Multi-Factor Verification & Offline 6-Digit PIN",
      problem: "Standard e-signatures rely solely on unauthenticated email links that can be intercepted by corporate email administrators or phishing gateways.",
      solution: "Multi-layered recipient authentication: Email OTP, EU eIDAS Qualified Electronic Signature (QES) validation, and an out-of-band 6-digit offline PIN required to decrypt and sign the envelope.",
      bullets: [
        "Out-of-band 6-digit offline verification PIN delivered via Signal/SMS/phone",
        "Email OTP challenge verification with cryptographic session gating",
        "EU eIDAS Qualified Electronic Signature & Trust Service Provider (TSP) support"
      ],
      icon: KeyRound,
      badge: "Dual Verification"
    },
    {
      id: "branding-payments-compliance",
      title: "Corporate Branding, Payments & FDA 21 CFR Part 11",
      problem: "SaaS e-sign tools force generic third-party branding onto customer contracts and fail strict regulatory audit trail standards for pharmaceuticals and finance.",
      solution: "Embed custom 500x500 company logos, business address, and custom legal disclosures. Collect instant contract execution payments via Stripe/PayPal with non-repudiation audit certificates.",
      bullets: [
        "Custom 500x500 logo, legal disclosures, and branded execution envelopes",
        "Integrated payment collection (Stripe, PayPal, wire) upon contract execution",
        "FDA 21 CFR Part 11, HIPAA, and GDPR Art. 32 compliant audit certificates"
      ],
      icon: ShieldCheck,
      badge: "Enterprise Audit"
    }
  ];

  const faqs = [
    {
      q: "Are electronic signatures legally binding with Stealth Sign?",
      a: "Yes. Stealth Sign adheres to the US ESIGN Act (2000), UETA, and EU eIDAS Regulation (No 910/2014) for legally binding electronic signatures. Every executed document includes an immutable audit certificate with IP addresses, SHA-256 digests, and chronological event logs."
    },
    {
      q: "How does Zero-Fee Bitcoin Timestamping (OpenTimestamps) work?",
      a: "Stealth Sign calculates the SHA-256 cryptographic digest of your document in your browser. This digest is submitted to public OpenTimestamps calendar servers which combine hashes into a Merkle tree and anchor the root into the Bitcoin blockchain. Because thousands of hashes share a single Bitcoin transaction, the timestamping is 100% free with zero cryptocurrency fees."
    },
    {
      q: "Can counterparties sign documents without creating an account?",
      a: "Yes. Senders generate a public, self-service counterparty signing link (/sign/[id]). Recipients open the link directly in any mobile or desktop browser, authenticate with their 6-digit offline PIN or OTP, and sign smoothly without registering."
    },
    {
      q: "Can I collect payments when a customer signs an agreement?",
      a: "Yes. You can attach a payment link (Stripe Payment Link, PayPal, or invoice URL) along with the requested amount and currency. The counterparty is presented with the payment gate during the signing ceremony and can submit verification instantly."
    },
    {
      q: "Where do I access Stealth Sign in the sovereign workspace?",
      a: "Stealth Sign is a dedicated application positioned right below Stealth CRM in the Business navigation menu. You can access the full studio directly at /stealthsign."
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
            <span>BUSINESS // SOVEREIGN DIGITAL SIGNATURE ENGINE</span>
          </div>

          {/* Product Headline */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
            Stealth Sign
          </h1>

          {/* Subheading */}
          <p className="text-lg sm:text-xl md:text-2xl lg:text-[26px] font-extrabold text-[#111111] tracking-tight mb-5 max-w-5xl mx-auto whitespace-normal md:whitespace-nowrap">
            Legally-binding e-signatures with zero-fee Bitcoin timestamping.
          </p>

          {/* Clear Child-Friendly Narrative */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-3xl mx-auto leading-relaxed font-normal mb-8">
            Signing documents with pen and paper is cumbersome and time-consuming. Stealth Sign lets you execute contracts from anywhere securely in your browser, complete with Bitcoin blockchain proof and custom branding.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <Link
              href="/stealthsign"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-sm transition shadow-sm cursor-pointer"
            >
              <span>Launch Stealth Sign</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-800 border border-[#E5E7EB] font-bold text-sm transition shadow-2xs cursor-pointer"
            >
              <span>View Pricing &amp; Plans</span>
            </Link>
          </div>

          {/* Live Interactive Feature Showcase */}
          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-4 sm:p-7 shadow-sm max-w-5xl mx-auto text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Stealth Sign Studio • Cryptographic Non-Repudiation
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> OpenTimestamps Ready
                </span>
                <span>•</span>
                <span>FDA 21 CFR Part 11</span>
              </div>
            </div>
            <ExpandableProductImage
              src="/screenshots/stealth_sign.webp"
              alt="Stealth Sign studio interface showing zero-knowledge e-signatures and Bitcoin OpenTimestamps verification"
              title="Stealth Sign"
              subtitle="Sovereign e-Signature Engine • OpenTimestamps Merkle Proof & Multi-Role Envelopes"
              badge="QES + Bitcoin Anchor"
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
              <PenTool className="w-3.5 h-3.5 text-slate-700" />
              <span>Digital Signature Sovereign Architecture</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4">
              Why Centralized E-Signs Fail —<br />And How Stealth Sign Fixes It
            </h2>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              We replaced proprietary cloud vendor lock-in with open cryptographic standards, Bitcoin timestamping, and client-side execution.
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
                  <Link href="/stealthsign" className="font-bold text-[#111111] hover:underline flex items-center gap-1 font-sans">
                    <span>Try Stealth Sign</span>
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
              Stealth Sign FAQs
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Clear, simple answers explaining how sovereign e-signatures, offline authentication, and Bitcoin timestamping work.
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

      {/* 4. SOVEREIGN NEWSLETTER & SECURITY BULLETINS */}
      <SovereignNewsletterBanner
        category="BITCOIN TIMESTAMPING // CRYPTOGRAPHIC AUDIT"
        title="Subscribe to Security Bulletins"
        description="Receive cryptographic timestamping advisories, eIDAS regulatory compliance notes, and sovereign workspace updates. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: "/pricing", label: "Explore Pricing & Plans" }}
      />
    </div>
  );
}
