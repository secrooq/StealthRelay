import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { Database, ShieldCheck, Lock, FileCheck, Server, AlertCircle, CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Data Processing Addendum (DPA) | StealthRelay (Secrooq Ltd.)',
  description: 'Data Processing Addendum (DPA) under GDPR Art. 28 and UK GDPR between Customer (Controller) and Secrooq Ltd. (Processor). Technical and Organizational Measures (TOMs), SCCs, and sub-processor governance.',
};

const TOC = [
  { id: 'definitions-scope', title: '1. Definitions & Scope' },
  { id: 'roles-instructions', title: '2. Roles of the Parties & Instructions' },
  { id: 'security-toms', title: '3. Technical & Organizational Measures (TOMs)' },
  { id: 'subprocessors-governance', title: '4. Sub-processor Authorization & Audit' },
  { id: 'data-subject-requests', title: '5. Assistance with Data Subject Requests' },
  { id: 'breach-notification', title: '6. Security Incident & Breach Notification' },
  { id: 'international-transfers', title: '7. Cross-Border Transfers (SCCs & IDTA)' },
  { id: 'audits-inspections', title: '8. Audits & Compliance Verification' },
  { id: 'termination-deletion', title: '9. Return & Deletion of Personal Data' },
  { id: 'schedule-details', title: '10. Schedule 1: Processing Particulars' },
];

export default function DataProcessingAddendumPage() {
  return (
    <LegalLayout
      title="Data Processing Addendum (DPA)"
      subtitle="Standard contractual data protection agreement between Customer (Data Controller) and Secrooq Ltd. (Data Processor) under GDPR Article 28."
      protocolCode="SEC-DPA-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="dpa"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">

        {/* Preamble Box */}
        <div className="p-6 rounded-2xl bg-slate-50 border border-[#E5E7EB] space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
            <FileCheck className="w-4 h-4 text-emerald-600" />
            Article 28 GDPR &amp; UK Data Protection Compliance
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            This Data Processing Addendum (&ldquo;DPA&rdquo;) supplements the <Link href="/terms" className="text-emerald-700 underline font-semibold">Terms of Service</Link> between <strong>Secrooq Ltd.</strong> (&ldquo;Processor&rdquo; or &ldquo;StealthRelay&rdquo;) and the business entity or organization accessing the services (&ldquo;Controller&rdquo; or &ldquo;Customer&rdquo;). This DPA applies to all processing of Customer Personal Data within the cryptographic architecture.
          </p>
        </div>

        {/* Section 1 */}
        <section id="definitions-scope" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. Definitions &amp; Scope
          </h2>
          <p className="text-slate-600">
            Terms defined in the EU GDPR (Regulation 2016/679) and the UK Data Protection Act 2018 (including &ldquo;Data Controller&rdquo;, &ldquo;Data Processor&rdquo;, &ldquo;Data Subject&rdquo;, &ldquo;Personal Data&rdquo;, &ldquo;Personal Data Breach&rdquo;, and &ldquo;Processing&rdquo;) shall carry identical meanings within this Addendum.
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li><strong>&ldquo;Customer Personal Data&rdquo;:</strong> Any personal data submitted by or on behalf of Customer into the StealthRelay platform.</li>
            <li><strong>&ldquo;Encrypted Payload&rdquo;:</strong> Customer content encrypted on Customer devices via client-side Web Crypto prior to transmission to Processor storage nodes.</li>
            <li><strong>&ldquo;Security Incident&rdquo;:</strong> Any confirmed breach of security leading to the accidental or unlawful destruction, loss, alteration, or unauthorized disclosure of Customer Personal Data.</li>
          </ul>
        </section>

        {/* Section 2 */}
        <section id="roles-instructions" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. Roles of the Parties &amp; Documented Instructions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <span className="font-bold text-[#111111] uppercase">Customer (Data Controller)</span>
              <p className="text-slate-600 font-sans">
                Controls the categories of data ingested, holds unilateral ownership of cryptographic master keys, and warrants lawful legal grounds (Art. 6 GDPR) for all processing.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <span className="font-bold text-[#111111] uppercase">Secrooq Ltd. (Data Processor)</span>
              <p className="text-slate-600 font-sans">
                Processes Customer Personal Data solely upon documented instructions from Customer (including storage, transit routing, and cryptographic zeroization) and never for secondary purposes.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section id="security-toms" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. Technical &amp; Organizational Measures (TOMs)
          </h2>
          <p className="text-slate-600">
            In accordance with GDPR Article 32, Processor implements and maintains industry-leading technical and organizational safeguards:
          </p>
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1">
              <div className="font-bold font-mono text-[#111111]">A. End-to-End Zero-Knowledge Encryption</div>
              <p className="text-slate-600">
                AES-256-GCM symmetric encryption applied in local client memory using keys derived via PBKDF2/Argon2id. Plaintext data is never visible to Processor infrastructure or staff.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1">
              <div className="font-bold font-mono text-[#111111]">B. Post-Quantum Lattice Key Encapsulation (ML-KEM-768)</div>
              <p className="text-slate-600">
                Lattice-based cryptographic defense complying with NIST FIPS 203 standards, safeguarding communication against retrospective quantum computing decryption attacks.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1">
              <div className="font-bold font-mono text-[#111111]">C. Ephemeral Edge Execution &amp; RAM Sanitization</div>
              <p className="text-slate-600">
                Inbound email relays run inside isolated serverless edge sandboxes. Metadata is bleached in volatile memory; runtime containers are destroyed immediately upon delivery.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-1">
              <div className="font-bold font-mono text-[#111111]">D. Access Control &amp; Zero Hardcoded Secrets</div>
              <p className="text-slate-600">
                Multi-factor authentication (MFA/TOTP), role-based permissions, automated vulnerability scanning, and strict separation between staging and production enclaves.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section id="subprocessors-governance" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. Sub-processor Authorization &amp; Advance Notice
          </h2>
          <p className="text-slate-600">
            Customer provides general written authorization for Processor to engage third-party sub-processors to furnish underlying cloud hosting, storage, and payment facilities:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1 text-xs sm:text-sm">
            <li><strong>Current Sub-processors:</strong> Stateless Sovereign Edge Compute &amp; Multi-Region Encrypted Object Storage Infrastructure (Ciphertext Storage Only), Stripe, Inc. (Payment Processing).</li>
            <li><strong>Notice of Intended Changes:</strong> Processor shall maintain an updated list of sub-processors and provide at least <strong>14 days advance electronic notice</strong> of new sub-processors. Customer may object to new sub-processors on reasonable data protection grounds within 10 days of notice.</li>
          </ul>
        </section>

        {/* Section 5 */}
        <section id="data-subject-requests" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. Assistance with Data Subject Requests (DSARs)
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Because Processor maintains a zero-knowledge architecture, Processor cannot inspect or extract encrypted customer records. Processor provides Controller with built-in export, download, and deletion tools in the administrative dashboard to fulfill Data Subject Access Requests (DSARs) directly. To the extent Controller requires assistance, Processor will provide prompt technical support upon request.
          </p>
        </section>

        {/* Section 6 */}
        <section id="breach-notification" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Security Incident &amp; Breach Notification (72-Hour SLA)
          </h2>
          <div className="p-5 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-2 text-rose-950">
            <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase text-rose-900">
              <AlertCircle className="w-4 h-4 text-rose-700" />
              Rapid Breach Notification Commitment
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              In accordance with Article 33 GDPR, Processor shall notify Customer without undue delay and, in any event, within <strong>72 hours</strong> of becoming aware of a confirmed Personal Data Breach affecting Customer Personal Data. Such notice shall describe the nature of the incident, affected data categories, estimated impact, and corrective measures taken.
            </p>
          </div>
        </section>

        {/* Section 7 */}
        <section id="international-transfers" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            7. International Transfers (Standard Contractual Clauses &amp; UK IDTA)
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Where processing involves the transfer of Customer Personal Data outside the European Economic Area (EEA) or the United Kingdom to countries without an adequacy decision, the parties hereby execute and incorporate:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li><strong>For EU Transfers:</strong> The European Commission Standard Contractual Clauses (SCCs) (Module 2: Controller-to-Processor), incorporated by reference into this DPA.</li>
            <li><strong>For UK Transfers:</strong> The UK International Data Transfer Addendum (IDTA) issued by the Information Commissioner&apos;s Office (ICO) under Section 119A(1) of the Data Protection Act 2018.</li>
          </ul>
        </section>

        {/* Section 8 */}
        <section id="audits-inspections" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            8. Audits &amp; Compliance Verification
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Upon written request, Processor shall make available to Customer all information reasonably necessary to demonstrate compliance with GDPR Article 28 obligations, including independent third-party penetration test reports, SOC 2 Type II summaries from underlying infrastructure providers, and open-source cryptographic audit logs.
          </p>
        </section>

        {/* Section 9 */}
        <section id="termination-deletion" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            9. Return &amp; Deletion of Personal Data
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Upon termination of subscription services, Customer may export all encrypted data via our automated tools. Following termination, Processor shall securely purge and overwrite all Customer Personal Data within thirty (30) days, unless applicable statutory law mandates retention.
          </p>
        </section>

        {/* Section 10 */}
        <section id="schedule-details" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            10. Schedule 1: Processing Particulars
          </h2>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs space-y-2 text-[#111111]">
            <div><span className="font-bold">Processor Legal Entity:</span> Secrooq Ltd. (Company Registered in England &amp; Wales)</div>
            <div><span className="font-bold">Registered Office:</span> 128 City Road, London, UK</div>
            <div className="flex items-center gap-2">
              <span className="font-bold">DPO Contact:</span>
              <ProtectedEmail type="secrooq" label="Data Protection Officer" />
            </div>
            <div><span className="font-bold">Subject Matter:</span> Provision of the zero-knowledge StealthRelay workspace suite (Relay, Vanish, Vault, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, Sign), email masking, and encrypted storage services.</div>
            <div><span className="font-bold">Duration of Processing:</span> Term of active subscription plus 30 days post-termination retention window.</div>
            <div><span className="font-bold">Categories of Data Subjects:</span> Customer employees, contractors, clients, and end-users.</div>
            <div><span className="font-bold">Types of Personal Data:</span> Contact emails, encrypted ciphertext payloads, access timestamps, and session continuity identifiers.</div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
}
