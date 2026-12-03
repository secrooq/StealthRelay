'use client';

import React, { useState } from 'react';
import { Lock, Mail, Copy, Check, Eye } from 'lucide-react';

interface ProtectedEmailProps {
  type: 'secrooq' | 'stealthrelay';
  label?: string;
  className?: string;
}

export default function ProtectedEmail({ type, label, className = '' }: ProtectedEmailProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Runtime obfuscation to prevent bots and scrapers from indexing plain email addresses
  const getEmail = () => {
    if (type === 'secrooq') {
      const u = String.fromCharCode(99, 116, 111); // "cto"
      const d = String.fromCharCode(115, 101, 99, 114, 111, 111, 113, 46, 99, 111, 109); // "secrooq.com"
      return `${u}@${d}`;
    } else {
      const u = String.fromCharCode(98, 117, 115, 105, 110, 101, 115, 115); // "business"
      const d = String.fromCharCode(115, 116, 101, 97, 108, 116, 104, 114, 101, 108, 97, 121, 46, 99, 111, 109); // "stealthrelay.com"
      return `${u}@${d}`;
    }
  };

  const handleReveal = (e: React.MouseEvent) => {
    e.preventDefault();
    setRevealed(true);
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const email = getEmail();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!revealed) {
    return (
      <button
        type="button"
        onClick={handleReveal}
        title="Anti-Scrape Protection: Click to reveal email address"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 transition-colors font-mono text-xs font-semibold cursor-pointer shadow-2xs ${className}`}
      >
        <Lock className="w-3 h-3 text-slate-400 group-hover:text-emerald-600 shrink-0" />
        <span>{label ? `${label}: ` : ''}[Click to Reveal Email]</span>
      </button>
    );
  }

  const email = getEmail();

  return (
    <span className={`inline-flex items-center gap-2 p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-mono text-xs font-semibold ${className}`}>
      <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
      <a
        href={`mailto:${email}`}
        className="text-emerald-800 hover:text-emerald-950 underline underline-offset-2"
        title="Send email"
      >
        {email}
      </a>
      <button
        type="button"
        onClick={handleCopy}
        title="Copy email address"
        className="ml-1 p-1 rounded hover:bg-emerald-200/60 text-emerald-700 transition"
      >
        {copied ? (
          <span className="flex items-center gap-0.5 text-[10px] text-emerald-800 font-bold">
            <Check className="w-3 h-3 text-emerald-600" />
            Copied
          </span>
        ) : (
          <Copy className="w-3 h-3" />
        )}
      </button>
    </span>
  );
}
