import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { ShieldCheck, CheckCircle2, Clock, RefreshCw, Mail } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Refund Policy & 14-Day Money-Back Guarantee | StealthRelay (Secrooq Ltd.)',
  description: 'Learn about our 14-day 100% money-back guarantee on all workspace plans and our streamlined no-questions-asked refund process.',
};

const TOC = [
  { id: 'money-back-guarantee', title: '1. 14-Day 100% Money-Back Guarantee' },
  { id: 'refund-eligibility', title: '2. Eligibility & Covered Plans' },
  { id: 'refund-process', title: '3. How to Request a Refund' },
  { id: 'cancellation-terms', title: '4. Cancellation & Workspace Reversion' },
  { id: 'statutory-rights', title: '5. EU & UK Statutory Rights' },
  { id: 'contact-billing', title: '6. Billing Support Contact' },
];

export default function RefundPolicyPage() {
  return (
    <LegalLayout
      title="Refund Policy & 14-Day Guarantee"
      subtitle="Complete transparency on our unconditional 14-day 100% money-back guarantee for all paid workspace tiers."
      protocolCode="SEC-REF-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="terms"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">

        {/* Guarantee Banner */}
        <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            100% Satisfaction Guarantee
          </div>
          <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
            Every initial subscription to a paid StealthRelay workspace tier (Starter, Pro, or Enterprise) is backed by our unconditional <strong>14-Day 100% Money-Back Guarantee</strong>. Across every encrypted app in your workspace, if StealthRelay does not meet your operational requirements, we will refund your payment in full with no questions asked.
          </p>
        </div>

        {/* Section 1 */}
        <section id="money-back-guarantee" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. 14-Day 100% Money-Back Guarantee
          </h2>
          <p className="text-slate-700">
            Secrooq Ltd. wants you to test StealthRelay with total peace of mind. You have <strong>14 full calendar days</strong> from the date of your initial subscription payment to request a complete refund.
          </p>
          <ul className="list-disc pl-5 text-slate-700 space-y-1.5 text-xs sm:text-sm">
            <li><strong>Full 100% Refund:</strong> You will receive a 100% reimbursement of the subscription fees paid, including applicable taxes collected.</li>
            <li><strong>No Interrogation:</strong> You do not need to provide a justification or technical rationale, though we always welcome constructive feedback.</li>
            <li><strong>Reversal to Free Tier:</strong> Upon refund processing, your workspace seamlessly transitions back to the Free Sovereign Tier (1 workspace, 1 user, 2 GB storage). Your encrypted data remains intact unless you choose to execute a permanent wipe.</li>
          </ul>
        </section>

        {/* Section 2 */}
        <section id="refund-eligibility" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. Eligibility &amp; Covered Plans
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border border-[#E5E7EB] rounded-xl overflow-hidden">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-slate-800">
                <tr>
                  <th className="p-3 text-left">Workspace Tier</th>
                  <th className="p-3 text-left">Monthly Billing</th>
                  <th className="p-3 text-left">Yearly Billing</th>
                  <th className="p-3 text-left">Money-Back Window</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-slate-700">
                <tr>
                  <td className="p-3 font-bold text-black">Starter ($19/mo or $15/mo yearly per workspace — 100 GB, All products)</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 font-bold">14 Calendar Days</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Pro ($49/mo or $41/mo yearly per workspace — 500 GB, All products)</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 font-bold">14 Calendar Days</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Enterprise ($99/mo or $79/mo yearly per workspace — 3 TB, All products)</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 text-emerald-700">Eligible</td>
                  <td className="p-3 font-bold">14 Calendar Days</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 pt-1">
            * Note: Annual subscriptions are eligible for a 100% refund during the first 14 days of inception. After the 14-day window elapses, annual subscriptions remain active through the end of the 12-month period and will not auto-renew if cancelled.
          </p>
        </section>

        {/* Section 3 */}
        <section id="refund-process" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. How to Request a Refund
          </h2>
          <p className="text-slate-700">
            Requesting a refund is simple and fast:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-slate-900 uppercase">Method 1: Billing Console</span>
              <p className="text-slate-600 font-sans">
                Navigate to your Workspace Settings &rarr; Billing Portal and select &ldquo;Cancel Subscription &amp; Request 14-Day Refund&rdquo;.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-slate-900 uppercase">Method 2: Email Our Desk</span>
              <div className="text-slate-600 font-sans flex flex-wrap items-center gap-1.5">
                <span>Contact</span>
                <ProtectedEmail type="stealthrelay" label="Billing Operations" />
                <span>with your workspace ID or registered email. We process requests within 24 hours.</span>
              </div>
            </div>
          </div>
          <p className="text-slate-700 text-xs sm:text-sm">
            Refunds are credited directly back to the original payment card or payment method via Stripe within <strong>3 to 5 business days</strong> depending on your financial institution.
          </p>
        </section>

        {/* Section 4 */}
        <section id="cancellation-terms" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. Cancellation After 14 Days &amp; Renewal Control
          </h2>
          <p className="text-slate-700 text-xs sm:text-sm">
            If you cancel after the initial 14-day window has expired, your cancellation will take effect at the conclusion of your current billing period (month-end or year-end). You will continue to have full access to your workspace capacity through the remainder of that period, and your card will not be billed again.
          </p>
        </section>

        {/* Section 5 */}
        <section id="statutory-rights" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. EU &amp; UK Statutory Consumer Protections
          </h2>
          <p className="text-slate-700 text-xs sm:text-sm">
            Nothing in this policy limits or affects your statutory rights under the UK Consumer Rights Act 2015, the UK Consumer Contracts Regulations 2013, or Directive 2011/83/EU on Consumer Rights. Our 14-day 100% money-back guarantee is designed to harmonize with and exceed all applicable statutory withdrawal standards.
          </p>
        </section>

        {/* Section 6 */}
        <section id="contact-billing" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Billing &amp; Invoicing Contact
          </h2>
          <p className="text-slate-700 text-xs sm:text-sm">
            For VAT invoices, enterprise PO processing, or assistance with an active refund:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-slate-800">
            <div className="font-bold">Secrooq Ltd. — Global Billing Operations</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Billing Operations:</span>
              <ProtectedEmail type="stealthrelay" label="Billing Desk" />
            </div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
}
