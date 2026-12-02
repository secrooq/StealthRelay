import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { Lock, Shield, EyeOff, Server, Database, UserCheck, Cpu, Globe, Sliders } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy | StealthRelay (Secrooq Ltd.)',
  description: 'StealthRelay Privacy Policy. Zero-Knowledge client-side encryption, Google Consent Mode v2 integration, zero plaintext persistence, GDPR/UK GDPR & CCPA rights.',
};

const TOC = [
  { id: 'data-controller', title: '1. Data Controller Identification' },
  { id: 'zero-knowledge-principle', title: '2. The Zero-Knowledge Architecture' },
  { id: 'information-collected', title: '3. What Information We Collect' },
  { id: 'google-consent-mode', title: '4. Google Consent Mode v2 Integration' },
  { id: 'analytics-telemetry', title: '5. Analytics & Edge Security Telemetry' },
  { id: 'subprocessors', title: '6. Authorized Infrastructure & Payment Partners' },
  { id: 'retention-shredding', title: '7. Retention, Shredding & Purge Protocols' },
  { id: 'gdpr-uk-rights', title: '8. GDPR & UK GDPR Data Subject Rights' },
  { id: 'ccpa-us-rights', title: '9. California (CCPA/CPRA) & US Rights' },
  { id: 'dpo-contact', title: '10. Data Protection Officer (DPO) Contact' },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="How Secrooq Ltd. implements mathematical privacy, zero-knowledge isolation, and rigorous international regulatory compliance across StealthRelay."
      protocolCode="SEC-PRIV-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="privacy"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">

        {/* Executive Summary Box */}
        <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
            <Shield className="w-4 h-4 text-emerald-700" />
            Our Mathematical Privacy Pledge
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            At StealthRelay, privacy is not a marketing promise—it is an algorithmic constant. We engineer our platform so that <strong>we cannot read your encrypted files, contracts, chats, or notes even if compelled by third parties</strong>. Your master cryptographic keys are derived locally on your device and are never sent to our servers.
          </p>
        </div>

        {/* Section 1 */}
        <section id="data-controller" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. Data Controller Identification
          </h2>
          <p className="text-slate-600">
            For the purposes of the UK General Data Protection Regulation (UK GDPR), the EU General Data Protection Regulation (EU GDPR 2016/679), and relevant data protection laws, the data controller for account registration, billing data, and website visitors is:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-[#111111]">
            <div className="font-bold">Secrooq Ltd.</div>
            <div>Company Incorporated in England and Wales (United Kingdom)</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Data Protection Office:</span>
              <ProtectedEmail type="secrooq" label="Data Protection Officer (DPO)" />
            </div>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm">
            For customer content encrypted across our 16 workspace applications (Relay, Vanish, Vault, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, and Sign), you act as the <strong>Data Controller</strong> and Secrooq Ltd. acts solely as a <strong>Data Processor</strong> governed by our <Link href="/dpa" className="text-emerald-700 underline font-semibold">Data Processing Addendum (DPA)</Link>.
          </p>
        </section>

        {/* Section 2 */}
        <section id="zero-knowledge-principle" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. The Zero-Knowledge Cryptographic Architecture
          </h2>
          <p className="text-slate-600">
            Standard centralized platforms decrypt your communications on their servers. StealthRelay is architecturally incapable of doing so:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">Client-Side WebCrypto</span>
              <p className="text-slate-600 font-sans">
                AES-GCM 256-bit symmetric encryption and PBKDF2/Argon2id key derivation occur exclusively inside your local browser sandbox.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">RAM EXIF Bleaching</span>
              <p className="text-slate-600 font-sans">
                OffscreenCanvas redrafts photo buffers in volatile memory to strip GPS tags, device identifiers, and timestamps before encryption.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">Post-Quantum Shield</span>
              <p className="text-slate-600 font-sans">
                Hybrid lattice key exchange (NIST FIPS 203 ML-KEM-768) prevents &ldquo;Harvest Now, Decrypt Later&rdquo; adversary attacks.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section id="information-collected" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. What Information We Collect &amp; Process
          </h2>
          <div className="space-y-4 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-2">
              <h3 className="font-bold font-mono text-[#111111] uppercase">A. Account &amp; Identity Credentials</h3>
              <p className="text-slate-600">
                To authenticate your workspace sessions, we collect your primary administrative email address. If configured, we store cryptographic public keys and two-factor authentication (TOTP) secrets in salted form. We <strong>never store or transmit your master password</strong>.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-2">
              <h3 className="font-bold font-mono text-[#111111] uppercase">B. Billing &amp; Subscription Information</h3>
              <p className="text-slate-600">
                Payment transactions are processed directly by our PCI-DSS Level 1 certified partner, Stripe Inc. Secrooq Ltd. never receives, stores, or processes complete credit card numbers. We retain only workspace plan tiers, billing cycle renewal timestamps, and VAT country identifiers.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-2">
              <h3 className="font-bold font-mono text-[#111111] uppercase">C. Encrypted Ciphertext Payloads</h3>
              <p className="text-slate-600">
                Encrypted vault files, passwords, notes, and messages are received and stored exclusively as high-entropy ciphertext buffers. Because we possess no decryption keys, ciphertext is mathematically pseudorandom and impossible for our staff or cloud hosts to decipher.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-2">
              <h3 className="font-bold font-mono text-[#111111] uppercase">D. Ephemeral Ingress Email Relays</h3>
              <p className="text-slate-600">
                Inbound emails received by your disposable StealthRelay aliases are processed in ephemeral zero-log edge memory, scrubbed, and forwarded to your true inbox. No email logs, body texts, or sender-recipient graphs persist to disk.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section id="google-consent-mode" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. Google Consent Mode v2 Integration
          </h2>
          <p className="text-slate-600">
            StealthRelay strictly implements <strong>Google Consent Mode v2</strong> to adhere to EU User Consent Policy and digital privacy mandates:
          </p>
          <div className="p-5 rounded-2xl bg-slate-50 border border-[#E5E7EB] space-y-3">
            <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase text-[#111111]">
              <Sliders className="w-4 h-4 text-emerald-600" />
              Dynamic Consent Parameters
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Before you make a selection on our Cookie &amp; Privacy Consent banner, all four Google Consent Mode v2 parameters default to <code className="bg-slate-200 px-1 py-0.5 rounded text-red-700 font-bold">denied</code>:
            </p>
            <ul className="text-xs font-mono space-y-1.5 text-slate-600">
              <li>• <span className="font-bold">analytics_storage:</span> Controls whether Google Analytics cookies may be set.</li>
              <li>• <span className="font-bold">ad_storage:</span> Controls whether advertising storage cookies are allowed.</li>
              <li>• <span className="font-bold">ad_user_data:</span> Governs transmission of user data to Google for marketing attribution.</li>
              <li>• <span className="font-bold">ad_personalization:</span> Governs whether personalized remarketing ads can be served.</li>
            </ul>
            <p className="text-xs text-slate-500 pt-1">
              If you click &ldquo;Essential Only&rdquo;, these parameters remain denied. If you accept or customize your choices, our frontend dispatches a dynamic <code>gtag(&apos;consent&apos;, &apos;update&apos;, ...)</code> signal, adjusting tag execution in real time without refreshing the page.
            </p>
          </div>
        </section>

        {/* Section 5 */}
        <section id="analytics-telemetry" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. Analytics &amp; Telemetry (Zero Workspace Tracking)
          </h2>
          <p className="text-slate-600">
            We utilize carefully configured, privacy-hardened analytics tools only on public marketing surfaces—never inside your encrypted workspace sessions:
          </p>
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="font-bold font-mono text-[#111111]">Microsoft Clarity (Consent-Gated Public Pages Only)</div>
              <p className="text-slate-600">
                Helps us understand how visitors navigate public marketing pages. Clarity operates with strict input masking so form inputs and sensitive keystrokes are never recorded, and activates only when analytics consent is granted.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="font-bold font-mono text-[#111111]">Google Analytics 4 (Consent-Gated)</div>
              <p className="text-slate-600">
                Measures aggregate traffic and page compatibility with anonymized IP addresses. Inside your 16 authenticated StealthRelay workspace apps, zero behavioral analytics or AI assistants run.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="font-bold font-mono text-[#111111]">Stateless Edge Telemetry &amp; Anti-Bot Defense</div>
              <p className="text-slate-600">
                Cookieless edge latency checks and stateless anti-bot proofs protect booking pages and authentication endpoints against automated abuse without tracking users across the web.
              </p>
            </div>
          </div>
        </section>

        {/* Section 6 */}
        <section id="subprocessors" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Authorized Sub-processors
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Secrooq Ltd. engages trusted enterprise infrastructure and billing vendors that adhere to strict contractual data protection agreements. All encrypted user files arrive at storage infrastructure already sealed client-side:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border border-[#E5E7EB] rounded-xl overflow-hidden">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[#111111]">
                <tr>
                  <th className="p-3 text-left">Sub-processor Category</th>
                  <th className="p-3 text-left">Purpose</th>
                  <th className="p-3 text-left">Regions</th>
                  <th className="p-3 text-left">Security Safeguards</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-slate-600">
                <tr>
                  <td className="p-3 font-bold text-black">Sovereign Edge Compute Network</td>
                  <td className="p-3">Stateless Transport Routing, Email Mask Dispatch &amp; DDoS Mitigation</td>
                  <td className="p-3">Global Edge (UK / EU / US)</td>
                  <td className="p-3">Ephemeral RAM Processing, Standard Contractual Clauses</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Multi-Region Object Storage Providers</td>
                  <td className="p-3">Sharded AES-256-GCM Ciphertext Persistence (Zero Plaintext)</td>
                  <td className="p-3">UK / EU / US Regions</td>
                  <td className="p-3">SOC 2 Type II, Client-Held Encryption Keys Only</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">Stripe, Inc.</td>
                  <td className="p-3">Billing &amp; Payment Processing</td>
                  <td className="p-3">UK / EU / US</td>
                  <td className="p-3">PCI-DSS Level 1 Service Provider</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 7 */}
        <section id="retention-shredding" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            7. Retention, Shredding &amp; Cryptographic Purge Protocols
          </h2>
          <ul className="list-disc pl-5 text-slate-600 space-y-2 text-xs sm:text-sm">
            <li><strong>Immediate Volatile Shredding:</strong> Images sanitized via offscreen canvas bleaching are wiped from memory immediately upon upload completion.</li>
            <li><strong>Burn Links:</strong> Ephemeral shared secrets generated via StealthVanish delete their key references instantly after the programmed burn countdown or single-view threshold is reached.</li>
            <li><strong>Account Termination:</strong> If an account is deleted, all associated metadata records are purged within 72 hours, and associated encrypted blobs are rendered permanently orphaned and irrecoverable.</li>
          </ul>
        </section>

        {/* Section 8 */}
        <section id="gdpr-uk-rights" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            8. GDPR &amp; UK GDPR Data Subject Rights
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Under Chapter III of the GDPR and UK Data Protection Act 2018, you possess comprehensive statutory rights:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50">
              <span className="font-bold text-[#111111]">• Right of Access (Art. 15):</span> Request confirmation of whether your personal data is processed and obtain an export copy.
            </div>
            <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50">
              <span className="font-bold text-[#111111]">• Right to Rectification (Art. 16):</span> Update inaccurate or incomplete registration information.
            </div>
            <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50">
              <span className="font-bold text-[#111111]">• Right to Erasure (Art. 17):</span> Request complete deletion of your account and metadata records (&ldquo;Right to be Forgotten&rdquo;).
            </div>
            <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50">
              <span className="font-bold text-[#111111]">• Right to Data Portability (Art. 20):</span> Export your ciphertext payloads and configuration parameters in JSON format.
            </div>
          </div>
          <div className="text-slate-600 text-xs sm:text-sm pt-2 flex flex-wrap items-center gap-1.5">
            <span>To exercise these rights, submit a formal request to our Data Protection Officer at:</span>
            <ProtectedEmail type="secrooq" label="DPO" />
            <span>We respond to all verified requests within thirty (30) days without charge.</span>
          </div>
        </section>

        {/* Section 9 */}
        <section id="ccpa-us-rights" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            9. California (CCPA/CPRA) &amp; US State Privacy Rights
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Under the California Consumer Privacy Act (CCPA) as amended by the California Privacy Rights Act (CPRA), California residents are entitled to specific disclosures:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li><strong>We Do Not Sell or Share Personal Information:</strong> Secrooq Ltd. has not sold, rented, or shared personal information for monetary or other valuable consideration in the preceding 12 months.</li>
            <li><strong>Right to Know &amp; Delete:</strong> You have the right to request disclosure of the categories and specific pieces of personal information collected, and to request erasure.</li>
            <li><strong>Non-Discrimination:</strong> We will not discriminate against you for exercising any of your CCPA/CPRA rights.</li>
          </ul>
        </section>

        {/* Section 10 */}
        <section id="dpo-contact" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            10. Data Protection Officer (DPO) Contact &amp; Regulatory Inquiries
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            If you have questions, concerns, or complaints regarding our privacy practices or our implementation of Google Consent Mode v2, please reach out to our dedicated privacy counsel:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-[#111111]">
            <div className="font-bold">Secrooq Ltd. — Data Protection Office</div>
            <div>Attn: Data Protection Officer (DPO)</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Official DPO Email:</span>
              <ProtectedEmail type="secrooq" label="DPO Contact" />
            </div>
            <div className="pt-1 text-slate-500 text-[11px]">UK Supervisory Authority: Information Commissioner&apos;s Office (ICO), Wycliffe House, Water Lane, Wilmslow, SK9 5AF</div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
}
