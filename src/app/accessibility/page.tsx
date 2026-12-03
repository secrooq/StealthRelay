import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import ProtectedEmail from '@/components/ProtectedEmail';

export const metadata: Metadata = {
  title: 'Accessibility Statement | StealthRelay (Secrooq Ltd.)',
  description:
    'Secrooq Ltd. WCAG 2.1 Level AA accessibility commitment across the StealthRelay workspace and mobile PWA.',
};

const TOC = [
  { id: 'conformance', title: '1. WCAG 2.1 Level AA Commitment' },
  { id: 'features', title: '2. Accessible Design Across Our Suite' },
  { id: 'feedback', title: '3. Accessibility Support & Feedback' },
];

export default function AccessibilityPage() {
  return (
    <LegalLayout
      title="Accessibility Statement"
      subtitle="Our commitment to accessible design across desktop web and mobile PWA workspaces."
      protocolCode="SEC-A11Y-2026.11"
      lastUpdated="November 23, 2026"
      activeSlug="terms"
      tableOfContents={TOC}
    >
      <div className="space-y-10 text-[#111111] leading-relaxed text-sm sm:text-base">
        <section id="conformance" className="space-y-3">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            1. WCAG 2.1 Level AA Commitment
          </h2>
          <p className="text-slate-600">
            Secrooq Ltd. designs StealthRelay to conform with the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA across public documentation, marketing pages, and encrypted workspace applications on desktop and mobile PWA viewports.
          </p>
        </section>

        <section id="features" className="space-y-3">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            2. Accessible Design Across Our Suite
          </h2>
          <ul className="list-disc pl-5 text-slate-600 space-y-2 text-xs sm:text-sm">
            <li><strong>Semantic HTML &amp; ARIA Landmarks:</strong> Interactive drawers, workspace switchers, modals, and toolbars expose descriptive ARIA attributes.</li>
            <li><strong>Keyboard Navigation:</strong> Menus, modals, product galleries, and form controls remain navigable via keyboard focus order and standard shortcuts.</li>
            <li><strong>High-Contrast Daylight Typography:</strong> Clean high-contrast `#111111` ink on `#FCFCFA` warm surfaces improves legibility across desktop and mobile screens.</li>
          </ul>
        </section>

        <section id="feedback" className="space-y-3">
          <h2 className="text-xl font-black uppercase tracking-tight border-b border-[#F3F4F6] pb-2">
            3. Accessibility Support &amp; Feedback
          </h2>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs flex flex-wrap items-center gap-2">
            <span className="font-bold">Accessibility Support (24–48h SLA):</span>
            <ProtectedEmail type="stealthrelay" label="Accessibility Support" />
          </div>
        </section>
      </div>
    </LegalLayout>
  );
}
