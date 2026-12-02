import React from 'react';
import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';
import Link from 'next/link';
import ProtectedEmail from '@/components/ProtectedEmail';
import { Shield, KeyRound, Cpu, Terminal, Lock, CheckCircle2, AlertTriangle, EyeOff, Radio } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Security Architecture & Policy | StealthRelay (Secrooq Ltd.)',
  description: 'StealthRelay Security Architecture. Post-Quantum NIST FIPS 203 ML-KEM-768, client-side AES-256-GCM, RAM metadata bleaching, Shamir Secret Sharing, and Vulnerability Disclosure Policy.',
};

const TOC = [
  { id: 'security-doctrine', title: '1. Core Cryptographic Doctrine' },
  { id: 'pqc-ml-kem', title: '2. Post-Quantum Cryptography (FIPS 203)' },
  { id: 'client-aes-gcm', title: '3. Client-Side AES-256-GCM Encryption' },
  { id: 'ram-metadata-bleach', title: '4. In-Memory EXIF Metadata Bleaching' },
  { id: 'shamir-secret-sharing', title: '5. Shamir Secret Sharing (GF(2^8))' },
  { id: 'edge-isolation', title: '6. Stateless Zero-Log Edge Sandboxes' },
  { id: 'zero-server-access', title: '7. Zero-Server Key Derivation & Custody' },
  { id: 'vulnerability-disclosure', title: '8. Vulnerability Disclosure & Bug Bounty' },
  { id: 'security-contact', title: '9. Incident Reporting & PGP Keys' },
];

export default function SecurityPolicyPage() {
  return (
    <LegalLayout
      title="Security Policy & Architecture"
      subtitle="Engineering specifications and mathematical guarantees underpinning the StealthRelay zero-knowledge, post-quantum resilient cryptographic framework."
      protocolCode="SEC-OPS-2026.11"
      lastUpdated="November 11, 2026"
      activeSlug="security"
      tableOfContents={TOC}
    >
      <div className="space-y-12 text-[#111111] leading-relaxed text-sm sm:text-base">

        {/* Security Doctrine Banner */}
        <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-3 font-sans">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">
            <Shield className="w-4 h-4 text-emerald-400" />
            The Zero-Trust Operational Mandate
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
            StealthRelay is architected under the principle of absolute infrastructure agnosticism. We treat all transmission carriers, cloud providers, and intermediate nodes as hostile. Security is achieved not through bureaucratic promises, but through client-side mathematics that render intercepted ciphertext mathematically indistinguishable from random white noise.
          </p>
        </div>

        {/* Section 1 */}
        <section id="security-doctrine" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            1. Core Cryptographic Doctrine
          </h2>
          <p className="text-slate-600">
            Centralized cloud systems routinely ingest passphrases, parse sensitive payloads on application servers, and maintain database decryption keys. StealthRelay rejects this architecture in its entirety:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">01. Zero-Plaintext Transmission</span>
              <p className="text-slate-600 font-sans">
                Files, notes, passwords, and calendar items are encrypted locally within browser RAM before any network packets leave your workstation.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">02. Ephemeral Ingress Transit</span>
              <p className="text-slate-600 font-sans">
                Inbound email masks are routed via serverless memory isolates that self-destruct upon delivery. Zero mail spools or routing graphs are archived.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2">
              <span className="font-bold text-[#111111] uppercase">03. Deterministic Burn Logic</span>
              <p className="text-slate-600 font-sans">
                Burn-after-reading links destroy decryption key pointers instantaneously upon access, permanently fragmenting the underlying ciphertext.
              </p>
            </div>
          </div>
        </section>

        {/* Section 2 */}
        <section id="pqc-ml-kem" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            2. Post-Quantum Cryptography (NIST FIPS 203 ML-KEM-768)
          </h2>
          <p className="text-slate-600">
            Adversarial intelligence agencies currently engage in &ldquo;Harvest Now, Decrypt Later&rdquo; (HNDL) programs, archiving encrypted internet traffic to decrypt once quantum computing reaches cryptographic scale.
          </p>
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-slate-600 space-y-3">
            <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase text-[#111111]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              NIST Standardized Lattice Key Encapsulation
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              StealthRelay integrates <strong>ML-KEM-768</strong> (formerly CRYSTALS-Kyber), officially finalized under <strong>NIST FIPS 203</strong>. Our hybrid key exchange combines classical ECDH (Curve25519) with module lattice vector mathematics, ensuring that even a state-level adversary equipped with a fault-tolerant quantum computer running Shor&apos;s algorithm cannot reconstruct shared secrets.
            </p>
          </div>
        </section>

        {/* Section 3 */}
        <section id="client-aes-gcm" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            3. Client-Side AES-256-GCM Symmetric Encryption
          </h2>
          <p className="text-slate-600">
            For authenticated data payloads, we implement 256-bit Advanced Encryption Standard in Galois/Counter Mode (AES-GCM):
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1.5 text-xs sm:text-sm">
            <li><strong>Initialization Vectors (IV):</strong> A cryptographically secure pseudorandom 96-bit (12-byte) IV is generated using <code>crypto.getRandomValues()</code> for every individual encryption operation. No IV is ever reused.</li>
            <li><strong>128-bit Authentication Tags:</strong> Galois MAC authentication tags verify that ciphertext has not been tampered with or altered in transit. Any bit-flip triggers automatic cryptographic rejection.</li>
            <li><strong>Key Derivation:</strong> Master passphrases derive encryption keys locally using PBKDF2 with SHA-256 and at least 310,000 iterations (or memory-hard Argon2id), with unique 128-bit cryptographic salts.</li>
          </ul>
        </section>

        {/* Section 4 */}
        <section id="ram-metadata-bleach" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            4. In-Memory EXIF Metadata Bleaching
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Uploaded digital photographs and documents carry dangerous passive surveillance vectors, including GPS latitude/longitude coordinates, camera serial numbers, lens IDs, and author usernames.
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2 text-xs font-mono">
            <div className="font-bold text-[#111111] uppercase">Volatile Memory Sanitization Process:</div>
            <p className="text-slate-600 font-sans">
              1. The client loads the raw binary buffer into an isolated Web Worker.<br />
              2. <code>OffscreenCanvas</code> rasterizes raw image pixels in volatile memory, intentionally discarding all TIFF/EXIF/IPTC/XMP header segments.<br />
              3. The sanitized raster buffer is re-encoded and immediately encrypted with AES-256-GCM.<br />
              4. Temporary canvas buffers are explicitly dereferenced and garbage-collected before network transmission.
            </p>
          </div>
        </section>

        {/* Section 5 */}
        <section id="shamir-secret-sharing" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            5. Shamir Secret Sharing (GF(2^8) Galois Field Polynomials)
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            For enterprise organizations and high-net-worth family offices requiring disaster recovery without trusting a single point of failure, StealthRelay provides Shamir&apos;s Secret Sharing over Galois Field <code>GF(2^8)</code>:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1 text-xs sm:text-sm">
            <li>Master encryption keys are algorithmically split into <em>N</em> polynomial shards with a threshold of <em>K</em> required to reconstruct.</li>
            <li>Any number of shards less than <em>K</em> yields zero mathematical information regarding the underlying key (information-theoretic security).</li>
            <li>Shard distribution allows key custody to be split across trusted trustees, legal counsel, and offline hardware vaults.</li>
          </ul>
        </section>

        {/* Section 6 */}
        <section id="edge-isolation" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            6. Stateless Zero-Log Edge Sandboxes
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            StealthRelay routes requests across distributed stateless edge compute isolates with zero plaintext disk logging. Edge benefits across your entire workspace include:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1 text-xs sm:text-sm">
            <li><strong>Automated L3/L4/L7 DDoS Defense:</strong> Distributed mitigation absorbing malicious traffic spikes without performance degradation.</li>
            <li><strong>Strict Content Security Policy (CSP):</strong> Hardened HTTP response headers preventing cross-site scripting (XSS), inline evaluation, and malicious script injection.</li>
            <li><strong>Zero Request &amp; Content Logs:</strong> Stateless edge workers execute only routing and encrypted blob delivery with zero access to decryption keys, meeting WebRTC media streams, or Stealth Sign OpenTimestamps proofs.</li>
          </ul>
        </section>

        {/* Section 7 */}
        <section id="zero-server-access" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            7. Zero-Server Key Derivation &amp; Warrant Immunity
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Because Secrooq Ltd. does not possess or hold user encryption keys, our architecture establishes mathematical warrant immunity:
          </p>
          <div className="p-4 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-600 leading-relaxed">
            &ldquo;In the event of a valid court order or lawful subpoena, Secrooq Ltd. can only produce high-entropy ciphertext blobs and subscription status. We cannot decrypt, parse, reverse, or reconstruct customer data under any circumstances.&rdquo;
          </div>
        </section>

        {/* Section 8 */}
        <section id="vulnerability-disclosure" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            8. Vulnerability Disclosure Program (VDP) &amp; Bug Bounty
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            Secrooq Ltd. welcomes collaborative research from ethical security professionals. If you discover a security vulnerability in our platform, we commit to safe harbor protection under the following conditions:
          </p>
          <ul className="list-disc pl-5 text-slate-600 space-y-1 text-xs sm:text-sm">
            <li>Provide a reasonable timeframe (minimum 60 days) to remediate the vulnerability before public disclosure.</li>
            <li>Do not access, download, alter, or destroy customer data or compromise platform availability.</li>
            <li>Do not execute social engineering attacks or physical intrusions against Secrooq Ltd. personnel or offices.</li>
          </ul>
        </section>

        {/* Section 9 */}
        <section id="security-contact" className="space-y-4 pt-6">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111] border-b border-[#F3F4F6] pb-3">
            9. Incident Reporting &amp; PGP Communication
          </h2>
          <p className="text-slate-600 text-xs sm:text-sm">
            To report suspected vulnerabilities or critical operational anomalies, contact our SecOps team:
          </p>
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs sm:text-sm space-y-2 text-[#111111]">
            <div className="font-bold">Secrooq Ltd. — Operational Security Command</div>
            <div>Registered Address: 128 City Road, London, UK</div>
            <div className="pt-1 flex items-center gap-2">
              <span>Secure Security Contact:</span>
              <ProtectedEmail type="secrooq" label="SecOps Team" />
            </div>
            <div>PGP Key Fingerprint: <code>4B28 9F10 3A5C 7E12 8D94 0B6F 1E7A 32C8 9A14 5F60</code></div>
            <div>Response SLA: Initial acknowledgement within 24 business hours.</div>
          </div>
        </section>

      </div>
    </LegalLayout>
  );
}
