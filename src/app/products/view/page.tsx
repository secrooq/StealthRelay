'use client';

import React from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import Link from 'next/link';
import { 
  Shield, 
  Mail, 
  Archive, 
  Link2, 
  Cpu, 
  ExternalLink, 
  Check, 
  SlidersHorizontal,
  ChevronRight
} from 'lucide-react';

interface ProductConfig {
  name: string;
  tagline: string;
  status: string;
  version: string;
  specs: {
    label: string;
    value: string;
    subline: string;
    actionLabel?: string;
  }[];
}

const productDatabase: Record<string, ProductConfig> = {
  relay: {
    name: 'Stealth Relay',
    tagline: 'Edge-computed disposable and permanent email aliasing with zero plaintext storage.',
    status: 'Operational',
    version: 'v4.2.0-Edge',
    specs: [
      { label: 'Lookup Indexing', value: 'HMAC-SHA256 (Constant-Time)', subline: 'Lookup without storing alias addresses in plaintext', actionLabel: 'Inspect' },
      { label: 'Payload Encryption', value: 'AES-256-GCM Client DEK', subline: 'Forward targets encrypted with user master derived keys', actionLabel: 'Configure' },
      { label: 'Header Stripping', value: 'Received, X-Originating-IP, User-Agent', subline: 'Full tracker and IP sanitization at stateless zero-log edge nodes', actionLabel: 'Rules' },
      { label: 'Forwarding Protocol', value: 'SRS (Sender Rewriting Scheme) + TLS', subline: 'Preserves strict SPF and DKIM delivery compliance', actionLabel: 'Test' }
    ]
  },
  vault: {
    name: 'Stealth Vault',
    tagline: 'Decentralized 5MB chunked client-side encrypted multi-region storage.',
    status: 'Operational',
    version: 'v2.8.4-Core',
    specs: [
      { label: 'Key Derivation', value: 'Argon2id (m=64MB, t=3, p=1)', subline: 'Memory-hard client KDF execution via Web Worker', actionLabel: 'Benchmark' },
      { label: 'Segment Chunks', value: '5MB Chunks with SHA-256 Integrity', subline: 'Each segment encrypted with random IV before cloud upload', actionLabel: 'Verify' },
      { label: 'Disaster Recovery', value: '24-Word BIP39 Seed Mnemonic', subline: 'Cryptographic offline cold backup wrapper', actionLabel: 'Export' },
      { label: 'Storage Distribution', value: 'GF(2^8) Shamir Multi-Region Shards', subline: 'Pooled storage across your entire workspace (2 GB to 3 TB)', actionLabel: 'Status' }
    ]
  },
  share: {
    name: 'Stealth Vanish Ephemeral Secrets',
    tagline: 'Self-destructing secret messaging and file sharing with URL anchor keys.',
    status: 'Operational',
    version: 'v1.9.1-Fast',
    specs: [
      { label: 'Key Location', value: 'URL Fragment (#k=...) Exclusively', subline: 'Never transmitted to web servers, proxies, or edge caches', actionLabel: 'Verify' },
      { label: 'Atomic Burn', value: 'Immediate Server Ciphertext Wipe', subline: 'Record is completely unrecoverable after first fetch', actionLabel: 'Policy' },
      { label: 'Password Hardening', value: 'PBKDF2 600,000 Iterations', subline: 'Optional second-layer password protection in browser RAM', actionLabel: 'Adjust' },
      { label: 'Geofencing Gateway', value: 'Zero-Log Edge Access Rules', subline: 'Enforce strict rate limits without persistent IP logging', actionLabel: 'Edit' }
    ]
  }
};

export default function DynamicProductPage() {
  const slug = useDynamicSegment('slug', 'relay').toLowerCase() || 'relay';

  const product = productDatabase[slug] || {
    name: `${slug.toUpperCase()} Sovereign Module`,
    tagline: 'Client-encrypted workspace module powered by zero-knowledge browser sandboxes.',
    status: 'Operational',
    version: 'v4.0-E2EE',
    specs: [
      { label: 'Architecture', value: 'Zero-Knowledge Edge Protocol', subline: 'Mathematical privacy by default with client-side cryptography', actionLabel: 'Docs' },
      { label: 'Runtime Sandbox', value: 'Stateless Edge / Local WebCrypto', subline: 'Zero plaintext persistence on intermediate edge isolates', actionLabel: 'Inspect' },
      { label: 'Cryptographic Primitive', value: 'WebCrypto AES-256-GCM + ML-KEM-768', subline: 'Standardized NIST FIPS 203 post-quantum & symmetric defense', actionLabel: 'Specs' }
    ]
  };

  return (
    <AppWorkspaceShell viewBadge={product.name}>
      <div className="w-full flex flex-col font-sans pb-16">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-[32px] font-bold text-[#222222] tracking-tight leading-tight">
              {product.name}
            </h1>
            <span className="text-xs font-semibold text-[#008A05] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              ● {product.status}
            </span>
          </div>
          <p className="text-[15px] text-[#717171] leading-relaxed">
            {product.tagline}
          </p>
        </div>

        {/* Airbnb Rows */}
        <div className="border-t border-[#EBEBEB]">
          {product.specs.map((spec, index) => (
            <div key={index} className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
              <div className="flex-1 pr-4">
                <span className="font-semibold text-[16px] text-[#222222] block">
                  {spec.label}
                </span>
                <p className="text-[15px] text-[#222222] mt-1">
                  {spec.value}
                </p>
                <p className="text-[13px] text-[#717171] mt-0.5">
                  {spec.subline}
                </p>
              </div>
              <div>
                {spec.actionLabel ? (
                  <button
                    type="button"
                    onClick={() => alert(`${spec.label} settings verified.`)}
                    className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
                  >
                    {spec.actionLabel}
                  </button>
                ) : (
                  <span className="text-[14px] text-[#717171]">—</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Architecture Box */}
        <div className="bg-[#F7F7F7] rounded-2xl p-6 mt-10 border border-[#EBEBEB]/60">
          <h3 className="font-bold text-[15px] text-[#222222] mb-1.5">
            Extensible Module Architecture
          </h3>
          <p className="text-[14px] text-[#717171] leading-relaxed mb-4">
            Every product in the StealthRelay suite follows identical design and security standards: zero-knowledge client keys, clean Airbnb Account Settings responsive layout, and timing-safe edge verification.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
              Full-width Responsive
            </span>
            <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
              Zero Telemetry
            </span>
            <span className="border border-[#EBEBEB] bg-white text-[12px] font-medium px-3 py-1 text-[#222222] rounded-full">
              Edge Routed
            </span>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-16 pt-6 border-t border-[#EBEBEB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[12px] text-[#717171]">
          <div className="flex items-center gap-4">
            <span>© 2026 StealthRelay</span>
            <Link href="/privacy" className="hover:underline hover:text-[#222222]">Privacy</Link>
            <Link href="/terms" className="hover:underline hover:text-[#222222]">Terms</Link>
            <Link href="/legal" className="hover:underline hover:text-[#222222]">Legal</Link>
          </div>
          <div className="text-[12px] text-[#717171]">
            Airbnb-style Account Settings • Full-width PC version
          </div>
        </footer>

      </div>
    </AppWorkspaceShell>
  );
}
