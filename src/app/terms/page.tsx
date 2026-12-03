import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { ShieldAlert, CheckCircle2, AlertTriangle, ArrowRight, Scale, Clock, RefreshCw, KeyRound, Globe, Ban } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service | StealthRelay (Secrooq Ltd.)',
  description: 'Official Terms of Service for StealthRelay, operated by Secrooq Ltd. (UK). Covers EU/UK withdrawal rights, 14-day 100% money-back guarantee, US state laws, DMCA, and zero-knowledge key custody.',
};

const TOC = [
  { id: 'entity-governance', title: '1. Entity & Governing Law' },
  { id: 'acceptance-eligibility', title: '2. Eligibility & Age Restrictions' },
  { id: 'eu-uk-withdrawal', title: '3. EU & UK Right of Withdrawal' },
  { id: 'money-back-guarantee', title: '4. 14-Day 100% Money-Back Guarantee' },
  { id: 'pricing-billing-subscriptions', title: '5. Pricing, Subscriptions & Tax' },
  { id: 'digital-orders-shipping', title: '6. Digital Provisioning & No Shipping' },
  { id: 'cryptographic-key-custody', title: '7. Cryptographic Key Custody & Waiver' },
  { id: 'ai-training-prohibition', title: '8. AI Usage & Non-Training Pledge' },
  { id: 'dmca-intellectual-property', title: '9. DMCA Safe Harbor & IP Policy' },
  { id: 'acceptable-use', title: '10. Acceptable Use & Conduct' },
  { id: 'data-processing-link', title: '11. Data Processing Addendum (DPA)' },
  { id: 'app-variance', title: '12. UI & Platform Variance' },
  { id: 'accessibility', title: '13. Accessibility Commitments (WCAG)' },
  { id: 'reviews-feedback', title: '14. Reviews & Feedback Policy' },
  { id: 'service-updates', title: '15. Updates & Cryptographic Deprecation' },
  { id: 'us-law-arbitration', title: '16. US Law, Liability & Dispute Resolution' },
];

export default function TermsOfServicePage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="The legally binding contract governing access to and utilization of the StealthRelay zero-knowledge cryptographic fabric, operated by Secrooq Ltd."
      protocolCode="SEC-TOS-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="terms"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">
        
        {/* Preamble / Quick Summary Box */}
        <div className="p-6 rounded-2xl bg-slate-50 border border-[#E5E7EB] space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
            <Scale className="w-4 h-4 text-emerald-600" />
            Executive Legal Summary
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            These Terms of Service constitute a binding agreement between you (&ldquo;User&rdquo;, &ldquo;Customer&rdquo;, or &ldquo;Workspace Administrator&rdquo;) and <strong>Secrooq Ltd.</strong>, a private limited company incorporated in England and Wales. StealthRelay is an air-gapped, zero-knowledge cryptographic software suite. You retain sole custody of your encryption keys; Secrooq Ltd. cannot access, inspect, or restore encrypted data if keys are misplaced. All paid workspace tiers include an unconditional <strong>14-day 100% money-back guarantee</strong>.
          </p>
        </div>

        {/* Section 1 */}
        <section id="entity-governance" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. Entity Identification &amp; Governing Law
          </h2>
          <p className="text-slate-600">
            This digital property, including the domain <code>stealthrelay.com</code>, associated client-side applications, and sovereign cloud infrastructure, is owned, maintained, and operated exclusively by:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-[#111111]">
            <div className="font-bold">Secrooq Ltd.</div>
            <div>Registered Company in England and Wales</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div>Jurisdiction: High Court of Justice, London, United Kingdom</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Official Legal Contact:</span>
              <ProtectedEmail type="secrooq" label="Legal Inquiries" />
            </div>
          </div>
          <p className="text-slate-600">
            Except where explicitly displaced by mandatory local consumer protection statutes (such as EU Member State directives or specific US state laws), these Terms are governed by and construed in accordance with the substantive laws of England and Wales.
          </p>
        </section>

        {/* Section 2 */}
        <section id="acceptance-eligibility" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. Acceptance &amp; Strict Age Restrictions (Under 18 Prohibition)
          </h2>
          <p className="text-slate-600">
            By provisioning an account, accessing public relay endpoints, or executing cryptographic operations through our platform, you confirm that you have read, understood, and agree to be bound by these Terms.
          </p>
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-slate-600 text-xs sm:text-sm space-y-2">
            <div className="flex items-center gap-2 font-bold font-mono uppercase text-[#111111]">
              <Ban className="w-4 h-4 text-amber-700" />
              Services Strictly Prohibited for Children (COPPA &amp; UK Age Code)
            </div>
            <p>
              StealthRelay is an enterprise-grade digital security platform engineered exclusively for individuals aged <strong>18 years or older</strong>. We do not solicit, target, or knowingly store personal information from children or minors under 18 years of age. Any account suspected of being operated by or on behalf of a minor under 18 will be terminated immediately and permanently wiped from volatile memory.
            </p>
          </div>
        </section>

        {/* Section 3 */}
        <section id="eu-uk-withdrawal" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. Statutory EU &amp; UK Consumer Right of Withdrawal
          </h2>
          <p className="text-slate-600">
            Under the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013 (UK) and Directive 2011/83/EU on Consumer Rights (EU), natural persons purchasing digital software services who qualify as consumers are legally entitled to a 14-day statutory cooling-off period.
          </p>
          <p className="text-slate-600">
            When you subscribe to a paid tier of StealthRelay, you request immediate provisioning of your cryptographic workspace sandbox. In harmony with statutory law and to exceed required consumer protections, Secrooq Ltd. provides an unconditional 100% refund guarantee as outlined in Section 4.
          </p>
        </section>

        {/* Section 4 */}
        <section id="money-back-guarantee" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. 14-Day 100% Money-Back Guarantee
          </h2>
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-slate-600 space-y-3">
            <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase text-[#111111]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Unconditional 100% Satisfaction Refund Policy
            </div>
            <p className="text-sm leading-relaxed">
              Every first-time subscription to a paid workspace tier (Starter, Pro, or Enterprise) includes our <strong>14-Day 100% Money-Back Guarantee</strong>. If you decide that StealthRelay does not meet your operational security, performance, or cryptographic requirements, you may cancel within 14 calendar days of your initial subscription date and receive a 100% full refund with no questions asked.
            </p>
            <ul className="text-xs font-mono space-y-2 text-slate-600 pt-1">
              <li className="flex flex-wrap items-center gap-1.5">
                <span>• Refund requests must be initiated via the Billing Portal or by contacting:</span>
                <ProtectedEmail type="stealthrelay" label="Billing Desk" />
                <span>within 14 days.</span>
              </li>
              <li>• Refunds are processed back to the original payment method via Stripe within 3–5 business days.</li>
              <li>• Upon refund issuance, the workspace reverts to the Free Sovereign Tier without data destruction unless requested.</li>
            </ul>
          </div>
        </section>

        {/* Section 5 */}
        <section id="pricing-billing-subscriptions" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. Pricing, Billing, Subscriptions &amp; Tax Compliance
          </h2>
          <p className="text-slate-600">
            StealthRelay offers transparent, workspace-level subscription tiers:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border border-[#E5E7EB] rounded-xl overflow-hidden">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[#111111]">
                <tr>
                  <th className="p-3 text-left">Tier Name</th>
                  <th className="p-3 text-left">Monthly Rate</th>
                  <th className="p-3 text-left">Yearly Rate</th>
                  <th className="p-3 text-left">Scope &amp; Included Workspaces</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-slate-600">
                <tr>
                  <td className="p-3 font-bold text-black">Free</td>
                  <td className="p-3">$0 forever</td>
                  <td className="p-3">$0 / year</td>
                  <td className="p-3">1 Workspace, 1 User, 2 GB combined storage, All products included</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Starter</td>
                  <td className="p-3">$19 / workspace / mo</td>
                  <td className="p-3">$15 / workspace / mo billed yearly</td>
                  <td className="p-3">Up to 5 Users per workspace, 100 GB combined storage, All products included</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Pro</td>
                  <td className="p-3">$49 / workspace / mo</td>
                  <td className="p-3">$41 / workspace / mo billed yearly</td>
                  <td className="p-3">Up to 10 Users per workspace, 500 GB combined storage, All products included</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Enterprise</td>
                  <td className="p-3">$99 / workspace / mo</td>
                  <td className="p-3">$79 / workspace / mo billed yearly</td>
                  <td className="p-3">Up to 30 Users per workspace, 3 TB combined storage, All products included</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>Complete Suite Included:</strong> Every tier provides full functional access to all StealthRelay encrypted modules—Stealth Relay, Vanish, Vault, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, and Sign—drawing from a single unified Vault storage pool per workspace.
          </p>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>Tax &amp; VAT:</strong> All displayed subscription prices are exclusive of applicable Value Added Tax (VAT), Goods and Services Tax (GST), or state and local sales taxes. Secrooq Ltd. collects statutory VAT/sales taxes at checkout in accordance with UK HMRC regulations, EU One-Stop-Shop (OSS) rules, and US economic nexus laws. Registered EU B2B entities may input a valid VAT Identification Number to utilize the reverse-charge mechanism.
          </p>
        </section>

        {/* Section 6 */}
        <section id="digital-orders-shipping" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Digital SaaS Provisioning &amp; Absence of Physical Shipping
          </h2>
          <p className="text-slate-600">
            StealthRelay is a 100% digital, serverless Software-as-a-Service (SaaS) platform. No physical products, dongles, USB hardware, or boxed media are packaged or physically shipped.
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li><strong>Instantaneous Provisioning:</strong> Upon successful checkout verification via Stripe, your workspace capacity, combined cryptographic Vault quota, user seats, and suite modules upgrade instantaneously across our edge network.</li>
            <li><strong>Confirmation of Digital Delivery:</strong> Receipt of electronic confirmation and workspace activation tokens constitutes complete and fulfilled digital delivery of your purchase.</li>
          </ul>
        </section>

        {/* Section 7 */}
        <section id="cryptographic-key-custody" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            7. Client-Side Cryptographic Key Custody &amp; Irreversible Loss Waiver
          </h2>
          <div className="p-5 rounded-2xl bg-rose-50/70 border border-rose-200 text-rose-950 space-y-3">
            <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Critical Zero-Knowledge Key Custody Notice
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              StealthRelay implements mathematically uncompromised zero-knowledge encryption using client-side Web Crypto AES-256-GCM and post-quantum lattice primitives (NIST FIPS 203 ML-KEM-768). All encryption and decryption keys are derived inside your local device RAM.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed font-semibold">
              SECROOQ LTD. DOES NOT MAINTAIN, POSSESS, STORE, OR HAVE ACCESS TO YOUR MASTER PASSPHRASE, ENCRYPTION KEYS, OR DECRYPTED PAYLOADS.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed">
              If you lose or forget your passphrase and fail to retain your local recovery key fragments, <strong>YOUR DATA WILL BE PERMANENTLY AND IRREVERSIBLY INACCESSIBLE</strong>. By agreeing to these Terms, you explicitly release Secrooq Ltd., its directors, employees, and infrastructure partners from any and all liability, damages, or claims arising from data loss resulting from forgotten or misplaced cryptographic keys.
            </p>
          </div>
        </section>

        {/* Section 8 */}
        <section id="ai-training-prohibition" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            8. Artificial Intelligence Policy: Absolute Non-Training Pledge
          </h2>
          <p className="text-slate-600">
            Unlike legacy software vendors, Secrooq Ltd. maintains a zero-tolerance policy against artificial intelligence exploitation of user data:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1.5">
              <span className="font-bold text-[#111111] uppercase">Zero LLM Model Training</span>
              <p className="text-slate-600 font-sans">
                We never feed, ingest, or utilize customer communications, email masks, uploaded files, or notes to train, fine-tune, or benchmark any machine learning or AI models.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1.5">
              <span className="font-bold text-[#111111] uppercase">No Third-Party AI Data Brokerage</span>
              <p className="text-slate-600 font-sans">
                Customer ciphertext and metadata are never sold, licensed, or shared with artificial intelligence aggregators or synthetic data brokers.
              </p>
            </div>
          </div>
        </section>

        {/* Section 9 */}
        <section id="dmca-intellectual-property" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            9. DMCA Safe Harbor, Copyright Infringement &amp; IP Protection
          </h2>
          <p className="text-slate-600">
            Secrooq Ltd. respects intellectual property rights and adheres to the safe harbor provisions of the Digital Millennium Copyright Act (17 U.S.C. § 512) and the UK Copyright, Designs and Patents Act 1988.
          </p>
          <p className="text-slate-600">
            Because StealthRelay stores encrypted binary blobs with client-held keys, we cannot inspect stored file contents. However, if a valid DMCA or copyright infringement notice identifying a publicly resolvable share link is submitted, we will immediately disable or delete the public locator link.
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs space-y-2 text-[#111111]">
            <div className="font-bold">Designated DMCA Copyright Agent:</div>
            <div>Secrooq Ltd. Legal &amp; Intellectual Property Division • 128 City Road, London, UK</div>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <span>DMCA Email:</span>
              <ProtectedEmail type="stealthrelay" label="DMCA Desk" />
            </div>
            <div>Subject Line Must Read: &ldquo;Formal Notice of Copyright Infringement (DMCA)&rdquo;</div>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>Repeat Infringer Policy:</strong> In accordance with statutory safe harbor requirements, Secrooq Ltd. maintains a policy that provides for the prompt termination in appropriate circumstances of workspace accounts of subscribers who are repeat infringers of copyright.
          </p>
        </section>

        {/* Section 10 */}
        <section id="acceptable-use" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            10. Acceptable Use Policy &amp; Prohibited Conduct
          </h2>
          <p className="text-slate-600">
            You agree not to misuse StealthRelay or assist anyone else in doing so. Specifically, you agree not to:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li>Dispatch unsolicited bulk commercial email (SPAM), automated phishing lures, or credential harvesting campaigns through our email aliases.</li>
            <li>Store or transmit Child Sexual Abuse Material (CSAM), non-consensual imagery, terrorist propaganda, or materials promoting severe bodily harm.</li>
            <li>Execute denial-of-service (DoS/DDoS) attacks against platform relays or reverse-engineer our serverless edge routing infrastructure.</li>
            <li>Violate international trade sanctions, export regulations, or weapon proliferation controls (e.g., US EAR, OFAC, or UK Trade Sanctions).</li>
          </ul>
        </section>

        {/* Section 11 */}
        <section id="data-processing-link" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            11. Data Processing Addendum (DPA) Incorporation
          </h2>
          <p className="text-slate-600">
            To the extent that Secrooq Ltd. processes personal data on your behalf as a data processor under Regulation (EU) 2016/679 (GDPR) or the UK Data Protection Act 2018, the terms of our <Link href="/dpa" className="text-emerald-700 underline font-semibold">Data Processing Addendum (DPA)</Link> are hereby incorporated by reference into these Terms.
          </p>
        </section>

        {/* Section 12 */}
        <section id="app-variance" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            12. Product &amp; App Presentation Variance
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            StealthRelay delivers cross-platform software across modern Web Browsers, Progressive Web Applications (PWA), Desktop wrappers, and mobile viewports. You acknowledge that user interface layouts, cryptographic derivation speeds (due to client hardware differences), canvas bleaching rendering capabilities, and push notifications may vary slightly across operating systems and screen resolutions without constituting a breach of service warranties.
          </p>
        </section>

        {/* Section 13 */}
        <section id="accessibility" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            13. Accessibility Commitments (WCAG 2.1 AA)
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm flex flex-wrap items-center gap-1.5">
            <span>Secrooq Ltd. is dedicated to ensuring digital accessibility for people with disabilities. We continually improve the user experience for everyone and apply relevant accessibility standards conforming to the <strong>Web Content Accessibility Guidelines (WCAG) 2.1 Level AA</strong>. For accommodations or accessibility feedback, contact:</span>
            <ProtectedEmail type="stealthrelay" label="Accessibility Support" />
          </p>
        </section>

        {/* Section 14 */}
        <section id="reviews-feedback" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            14. Reviews, Testimonials &amp; Customer Feedback Guidelines
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            In compliance with the US Consumer Review Fairness Act (CRFA) and UK fair trading principles, Secrooq Ltd. values genuine customer feedback. We never prohibit or suppress honest, non-defamatory product assessments. You grant Secrooq Ltd. a non-exclusive, worldwide, royalty-free license to use, reproduce, and display voluntary public feedback for product enhancement and promotional marketing.
          </p>
        </section>

        {/* Section 15 */}
        <section id="service-updates" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            15. Service Updates &amp; Cryptographic Protocol Deprecation
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            As cryptographic standards evolve (such as transitions from classical ECC to post-quantum lattice primitives), Secrooq Ltd. reserves the right to modify, upgrade, or deprecate older protocols. We will provide at least <strong>30 days advance notice</strong> via our administrative console and status dashboard for any material protocol retirement that requires user passphrase re-derivation.
          </p>
        </section>

        {/* Section 16 */}
        <section id="us-law-arbitration" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            16. US Law Compliance, Liability Limitations &amp; Dispute Resolution
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>US State Law Disclaimers:</strong> If you are a resident of California, you expressly waive California Civil Code § 1542, which provides: <em>&ldquo;A general release does not extend to claims that the creditor or releasing party does not know or suspect to exist in his or her favor at the time of executing the release...&rdquo;</em>
          </p>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>Limitation of Liability:</strong> TO THE MAXIMUM EXTENT PERMITTED UNDER APPLICABLE LAW, IN NO EVENT SHALL SECROOQ LTD., ITS OFFICERS, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, NOR ANY LOSS OF DATA, PROFITS, OR GOODWILL. IN NO EVENT SHALL SECROOQ LTD.&apos;S TOTAL AGGREGATE LIABILITY EXCEED THE GREATER OF ONE HUNDRED US DOLLARS ($100 USD) OR THE TOTAL AMOUNT PAID BY YOU TO SECROOQ LTD. IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
          </p>
          <p className="text-slate-600 text-xs sm:text-sm">
            <strong>Dispute Resolution &amp; Jurisdiction:</strong> For commercial entities and non-consumer disputes, all claims arising out of or relating to these Terms shall be resolved exclusively in the courts of England and Wales. Where US law mandates arbitration, disputes shall be resolved through confidential bilateral arbitration administered in accordance with standard commercial arbitration rules.
          </p>
        </section>

      </div>
    </LegalLayout>
  );
}
