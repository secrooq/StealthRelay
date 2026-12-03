import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { Shield, FileText, Lock, Database, Cookie, Scale, CheckCircle2, ArrowRight, ExternalLink, Sliders } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Legal & Regulatory Compliance Hub | StealthRelay (Secrooq Ltd.)',
  description: 'Overview of StealthRelay legal frameworks across our zero-knowledge workspace suite, GDPR compliance, DPA, Refund Policy, and Security Architecture governed by Secrooq Ltd. (UK).',
};

const LEGAL_DOCUMENTS = [
  {
    title: 'Terms of Service',
    href: '/terms',
    icon: FileText,
    badge: 'Binding Contract',
    desc: 'The complete legal agreement between you and Secrooq Ltd. covering all StealthRelay workspace products, tiers (Free, Starter, Pro, Enterprise), 14-day refund rights, key custody waiver, and DMCA policy.',
    tags: ['Secrooq Ltd.', 'Full Suite', '14-Day Refund', 'Key Custody', 'COPPA 18+']
  },
  {
    title: 'Privacy Policy',
    href: '/privacy',
    icon: Lock,
    badge: 'Mathematical Privacy',
    desc: 'Detailed disclosure of client-side encryption across all workspace apps, ephemeral email relays, zero outside AI ingestion, Google Consent Mode v2 integration, and GDPR/UK GDPR/CCPA rights.',
    tags: ['Zero-Knowledge', 'No Outside AI', 'No Plaintext', 'GDPR Art. 15-22']
  },
  {
    title: 'Data Processing Addendum (DPA)',
    href: '/dpa',
    icon: Database,
    badge: 'GDPR Article 28',
    desc: 'Contractual terms between Customer (Controller) and Secrooq Ltd. (Processor). Establishes Technical and Organizational Measures (TOMs), sub-processor governance, and Standard Contractual Clauses (SCCs).',
    tags: ['Controller-Processor', 'TOMs Safeguards', 'SCCs & UK IDTA', '72h SLA']
  },
  {
    title: 'Security Architecture & Policy',
    href: '/security',
    icon: Shield,
    badge: 'Post-Quantum FIPS 203',
    desc: 'Deep engineering specification covering client-side AES-256-GCM, NIST FIPS 203 ML-KEM-768/1024, RAM EXIF bleaching, Shamir Secret Sharing, WebRTC P2P calls, Bitcoin OpenTimestamps, and Bug Bounty policy.',
    tags: ['ML-KEM-768', 'AES-256-GCM', 'RAM Bleaching', '0 Logs']
  },
  {
    title: 'Cookie Policy',
    href: '/cookie-policy',
    icon: Cookie,
    badge: 'ePrivacy & PECR',
    desc: 'Full transparency regarding strictly necessary session identifiers, Google Consent Mode v2, and optional marketing analytics preferences.',
    tags: ['GCM v2', 'No Spyware', 'Zero Ad Profiling', 'Granular Consent']
  },
  {
    title: '14-Day Refund Policy',
    href: '/legal/refund',
    icon: Scale,
    badge: '100% Guarantee',
    desc: 'Clear, unconditional 14-day money-back guarantee across Starter, Pro, and Enterprise workspace plans, plus EU/UK statutory cooling-off rights.',
    tags: ['Starter / Pro / Enterprise', '14 Calendar Days', 'No Questions Asked']
  },
  {
    title: 'Legal Disclaimer',
    href: '/disclaimer',
    icon: FileText,
    badge: 'Liability Notice',
    desc: 'Clarifies zero-knowledge key recovery responsibilities, absence of custodial key escrow across all workspace applications, and uptime liability boundaries.',
    tags: ['Non-Custodial Keys', 'Full Suite', 'Eng. & Wales']
  },
  {
    title: 'Accessibility Statement',
    href: '/accessibility',
    icon: CheckCircle2,
    badge: 'WCAG 2.1 AA',
    desc: 'Secrooq Ltd. commitments to accessible design, keyboard navigation, and screen-reader compatibility across desktop web and mobile PWA workspaces.',
    tags: ['WCAG 2.1 AA', 'Keyboard Nav', 'PWA Accessible']
  }
];

export default function LegalHubPage() {
  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] font-sans selection:bg-[#111111] selection:text-white pb-24">
      {/* Header */}
      <section className="border-b border-[#E5E7EB] bg-white pt-14 pb-12">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-mono font-semibold uppercase tracking-wider mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
            Secrooq Ltd. Regulatory Governance
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight text-[#111111] mb-4">
            Legal &amp; Compliance Hub
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            StealthRelay is operated by <strong>Secrooq Ltd.</strong>, a private company incorporated in England and Wales. Explore our legally binding documentation, international privacy frameworks, and cryptographic architecture below.
          </p>
        </div>
      </section>

      {/* Grid of Legal Documents */}
      <section className="max-w-5xl mx-auto px-6 pt-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {LEGAL_DOCUMENTS.map((doc) => {
            const Icon = doc.icon;
            return (
              <Link
                key={doc.href}
                href={doc.href}
                className="group p-6 sm:p-7 rounded-2xl bg-white border border-[#E5E7EB] hover:border-slate-400 hover:shadow-lg transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-900 group-hover:bg-[#111111] group-hover:text-white transition-colors duration-200">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-slate-50 text-slate-600 border border-slate-200">
                      {doc.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-black transition-colors mb-2">
                    {doc.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-sans mb-4">
                    {doc.desc}
                  </p>
                </div>

                <div>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-50 text-slate-500 border border-slate-150"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[#F3F4F6] flex items-center justify-between text-xs font-mono font-semibold text-emerald-700 group-hover:text-emerald-800">
                    <span>Read Official Document</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Legal Contacts & Quick Inquiries */}
        <div className="mt-12 p-8 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h4 className="text-base font-bold text-slate-900 mb-1">
              Have a specialized enterprise compliance inquiry?
            </h4>
            <p className="text-xs sm:text-sm text-slate-600">
              Our legal counsel and Data Protection Officer are available to assist with custom DPAs, B2B procurement questionnaires, and vendor risk assessments.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
            <ProtectedEmail type="secrooq" label="Legal Counsel" />
            <ProtectedEmail type="stealthrelay" label="Enterprise Desk" />
          </div>
        </div>

      </section>
    </div>
  );
}
