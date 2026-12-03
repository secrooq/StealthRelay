import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import LegalLayout from '@/components/LegalLayout';
import ProtectedEmail from '@/components/ProtectedEmail';
import { ShieldAlert } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Legal Disclaimer | StealthRelay (Secrooq Ltd.)',
  description:
    'Legal disclaimer, non-custodial key responsibility, and liability limitations for the StealthRelay zero-knowledge suite operated by Secrooq Ltd.',
};

const TOC = [
  { id: 'service-scope', title: '1. Zero-Knowledge Suite Provision' },
  { id: 'key-custody', title: '2. Exclusive User Key Responsibility' },
  { id: 'lawful-alignment', title: '3. Acceptable Use & Lawful Alignment' },
  { id: 'liability', title: '4. Limitation of Liability' },
];

export default function DisclaimerPage() {
  return (
    <LegalLayout
      title="Legal Disclaimer"
      subtitle="General warranty disclaimers, non-custodial key responsibility, and liability limitations across StealthRelay."
      protocolCode="SEC-DISC-2026.11"
      lastUpdated="November 23, 2026"
      activeSlug="terms"
      tableOfContents={TOC}
    >
      <div className="space-y-10 text-[#111111] leading-relaxed text-sm sm:text-base">
        <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/70 text-amber-950 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm leading-relaxed m-0">
            <strong>Non-Custodial Architecture Notice:</strong> StealthRelay and its encrypted workspace modules operate strictly client-side under Secrooq Ltd. We possess zero technical ability to unlock your encrypted data if you lose your passphrase or recovery shards.
          </p>
        </div>

        <section id="service-scope" className="space-y-3 pt-2">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            1. Zero-Knowledge Suite Provision
          </h2>
          <p className="text-slate-600">
            StealthRelay provides browser-side encrypted tools across our unified workspace modules—Stealth Relay, Vanish, Vault, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, and Sign—on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; basis.
          </p>
        </section>

        <section id="key-custody" className="space-y-3 pt-2">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            2. Exclusive User Key Responsibility
          </h2>
          <p className="text-slate-600">
            Because encryption keys, passphrases, and EXIF metadata bleaching execute inside your browser RAM prior to cloud sync, you retain sole responsibility for preserving recovery kits and workspace passcodes.
          </p>
        </section>

        <section id="lawful-alignment" className="space-y-3 pt-2">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            3. Acceptable Use &amp; Lawful Alignment
          </h2>
          <p className="text-slate-600">
            StealthRelay is engineered strictly to protect legitimate organizational confidentiality, intellectual property, and personal privacy. Use for spam, abuse, or unlawful activity is expressly prohibited under our{' '}
            <Link href="/terms" className="text-emerald-700 underline font-semibold">
              Terms of Service
            </Link>
            .
          </p>
        </section>

        <section id="liability" className="space-y-3 pt-2">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            4. Limitation of Liability
          </h2>
          <p className="text-slate-600">
            To the fullest extent permitted by the laws of England and Wales, Secrooq Ltd. shall not be liable for indirect, incidental, or consequential damages arising from misplaced encryption seeds, external registrar disruptions, or upstream connectivity outages.
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs flex flex-wrap items-center gap-2">
            <span className="font-bold">Legal Compliance Desk:</span>
            <ProtectedEmail type="secrooq" label="Legal Notice" />
          </div>
        </section>
      </div>
    </LegalLayout>
  );
}
