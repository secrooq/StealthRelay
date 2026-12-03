import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import { Cookie, CheckCircle2, Shield, Info, ExternalLink } from 'lucide-react';
import OpenPreferencesButton from '@/components/OpenPreferencesButton';
import ProtectedEmail from '@/components/ProtectedEmail';

export const metadata: Metadata = {
  title: 'Cookie Policy | StealthRelay (Secrooq Ltd.)',
  description: 'StealthRelay Cookie Policy. Complete disclosure of strictly necessary, performance, and marketing cookies, with Google Consent Mode v2 granular controls.',
};

const TOC = [
  { id: 'cookie-principles', title: '1. What Are Cookies & Tokens?' },
  { id: 'google-consent-v2', title: '2. Google Consent Mode v2 Architecture' },
  { id: 'cookie-categories', title: '3. Cookie Classifications' },
  { id: 'cookie-inventory', title: '4. Complete Cookie Inventory' },
  { id: 'manage-preferences', title: '5. Managing Consent Preferences' },
  { id: 'browser-controls', title: '6. Browser-Level Controls' },
  { id: 'policy-updates', title: '7. Policy Revisions & Contact' },
];

export default function CookiePolicyPage() {
  return (
    <LegalLayout
      title="Cookie Policy"
      subtitle="Transparent disclosure of cookies, local storage identifiers, and client-side tokens used across StealthRelay under EU/UK ePrivacy regulations."
      protocolCode="SEC-COOK-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="cookie"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">

        {/* Highlight Box */}
        <div className="p-6 rounded-2xl bg-slate-50 border border-[#E5E7EB] space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
            <Cookie className="w-4 h-4 text-emerald-600" />
            Minimalist Telemetry Commitment
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Secrooq Ltd. designs StealthRelay to function with the absolute minimum number of tracking identifiers. We strictly adhere to the UK Privacy and Electronic Communications Regulations (PECR) and EU ePrivacy Directive (Directive 2002/58/EC). <strong>Non-essential analytics and marketing identifiers are never loaded without your affirmative consent.</strong>
          </p>
        </div>

        {/* Section 1 */}
        <section id="cookie-principles" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. What Are Cookies &amp; Local Storage Tokens?
          </h2>
          <p className="text-slate-600">
            A cookie is a small text file placed on your device by websites that you visit. Alongside HTTP cookies, modern web applications utilize <code>localStorage</code> and <code>sessionStorage</code> to preserve client-side parameters across page reloads.
          </p>
          <p className="text-slate-600">
            In our zero-knowledge platform, temporary storage is crucial: it allows your browser to cache intermediate cryptographic keys and session tokens in volatile memory so you don&apos;t have to re-enter your master passphrase on every sub-navigation.
          </p>
        </section>

        {/* Section 2 */}
        <section id="google-consent-v2" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. Google Consent Mode v2 Architecture
          </h2>
          <p className="text-slate-600">
            StealthRelay integrates directly with <strong>Google Consent Mode v2</strong>. By default, before you click any option on our consent banner, the system issues an initial command:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-900 text-slate-200 font-mono text-xs overflow-x-auto">
            <pre>{`gtag('consent', 'default', {
  'ad_storage': 'denied',
  'analytics_storage': 'denied',
  'ad_user_data': 'denied',
  'ad_personalization': 'denied',
  'wait_for_update': 500
});`}</pre>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm">
            Only when you explicitly click &ldquo;Accept All&rdquo; or toggle individual categories in our preferences panel will these values update to <code>granted</code>. If you choose &ldquo;Essential Only&rdquo;, all tracking remains strictly denied, and Google tags operate solely in a cookieless ping mode without storing persistent identifiers on your machine.
          </p>
        </section>

        {/* Section 3 */}
        <section id="cookie-categories" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. Cookie Classifications
          </h2>
          <div className="space-y-4 text-xs sm:text-sm">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-[#111111] uppercase">A. Strictly Necessary Cookies</span>
                <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold">Exempt from Consent</span>
              </div>
              <p className="text-slate-600">
                Required for core website security, cryptographic key caching, session continuity, and Turnstile bot defense. The website cannot function securely without these cookies.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-[#111111] uppercase">B. Performance &amp; Analytics Cookies</span>
                <span className="text-[10px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-bold">Requires Consent</span>
              </div>
              <p className="text-slate-600">
                Collect aggregated, non-personally identifiable telemetry through Google Analytics 4 and Microsoft Clarity to identify UI bugs, page load latency, and navigation bottlenecks.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-[#111111] uppercase">C. Marketing &amp; Attribution Cookies</span>
                <span className="text-[10px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-bold">Requires Consent</span>
              </div>
              <p className="text-slate-600">
                Measure the effectiveness of voluntary advertising campaigns on Google Ads. Used strictly to attribute conversions from marketing links without profiling user data.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section id="cookie-inventory" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. Complete Cookie &amp; Storage Inventory
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border border-[#E5E7EB] rounded-xl overflow-hidden">
              <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[#111111]">
                <tr>
                  <th className="p-3 text-left">Identifier Name</th>
                  <th className="p-3 text-left">Provider</th>
                  <th className="p-3 text-left">Category</th>
                  <th className="p-3 text-left">Lifespan</th>
                  <th className="p-3 text-left">Technical Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-slate-600">
                <tr>
                  <td className="p-3 font-bold text-black">stealth_session</td>
                  <td className="p-3">StealthRelay</td>
                  <td className="p-3 text-emerald-700 font-semibold">Strictly Necessary</td>
                  <td className="p-3">Session / 12 Hours</td>
                  <td className="p-3">Encrypted session token verifying client login.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">stealth_cookie_consent_v2</td>
                  <td className="p-3">StealthRelay</td>
                  <td className="p-3 text-emerald-700 font-semibold">Strictly Necessary</td>
                  <td className="p-3">1 Year</td>
                  <td className="p-3">Remembers your Google Consent Mode choices locally.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">stealth_edge_guard</td>
                  <td className="p-3">StealthRelay Edge Gateway</td>
                  <td className="p-3 text-emerald-700 font-semibold">Strictly Necessary</td>
                  <td className="p-3">30 Minutes</td>
                  <td className="p-3">Edge bot defense and automated DDoS challenge verification.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">_ga, _ga_*</td>
                  <td className="p-3">Google Analytics 4</td>
                  <td className="p-3 text-blue-700 font-semibold">Analytics</td>
                  <td className="p-3">2 Years</td>
                  <td className="p-3">Distinguishes unique users across marketing sessions.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">_clck, _clsk, CLID</td>
                  <td className="p-3">Microsoft Clarity</td>
                  <td className="p-3 text-blue-700 font-semibold">Analytics</td>
                  <td className="p-3">1 Year</td>
                  <td className="p-3">Anonymized session playback and interface heatmap metrics.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-black">_gcl_au, _gcl_aw</td>
                  <td className="p-3">Google Ads</td>
                  <td className="p-3 text-purple-700 font-semibold">Marketing</td>
                  <td className="p-3">90 Days</td>
                  <td className="p-3">Ad campaign conversion attribution.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 5 */}
        <section id="manage-preferences" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. Managing Your Consent Preferences
          </h2>
          <p className="text-slate-600">
            You maintain absolute control over your cookie choices at all times. You can open our consent configuration panel at any moment by clicking the button below or by selecting &ldquo;Cookie Preferences&rdquo; in the site footer:
          </p>
          <div className="pt-2">
            <OpenPreferencesButton />
          </div>
          <p className="text-xs text-slate-500 pt-1">
            Modifying preferences immediately dispatches an updated signal to Google Consent Mode and Microsoft Clarity, updating tracking state on the fly.
          </p>
        </section>

        {/* Section 6 */}
        <section id="browser-controls" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Browser-Level Controls
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            In addition to our on-site consent manager, most browsers permit you to block or delete cookies via settings. Refer to the official guides for your browser:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" className="p-3 rounded-lg border border-[#E5E7EB] bg-white hover:border-slate-400 transition flex items-center justify-between">
              <span>Google Chrome</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a href="https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop" target="_blank" rel="noopener noreferrer" className="p-3 rounded-lg border border-[#E5E7EB] bg-white hover:border-slate-400 transition flex items-center justify-between">
              <span>Mozilla Firefox</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a href="https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac" target="_blank" rel="noopener noreferrer" className="p-3 rounded-lg border border-[#E5E7EB] bg-white hover:border-slate-400 transition flex items-center justify-between">
              <span>Apple Safari</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a href="https://support.brave.com/hc/en-us/articles/360022806292-How-do-I-use-Shields-while-browsing" target="_blank" rel="noopener noreferrer" className="p-3 rounded-lg border border-[#E5E7EB] bg-white hover:border-slate-400 transition flex items-center justify-between">
              <span>Brave Browser</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          </div>
        </section>

        {/* Section 7 */}
        <section id="policy-updates" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            7. Policy Revisions &amp; Compliance Inquiries
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            We review this Cookie Policy periodically to reflect changes in our technology or applicable legal requirements. For any inquiries, contact our Privacy Operations team:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-[#111111]">
            <div className="font-bold">Secrooq Ltd. — Compliance &amp; Privacy Office</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Compliance Email:</span>
              <ProtectedEmail type="secrooq" label="Compliance Desk" />
            </div>
            <div>Subject Line: &ldquo;Inquiry: Cookie Policy &amp; Consent Management&rdquo;</div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
}
