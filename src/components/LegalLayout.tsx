'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield, FileText, Lock, Database, Cookie, ExternalLink, Printer, CheckCircle2 } from 'lucide-react';
import ProtectedEmail from '@/components/ProtectedEmail';

interface TocItem {
  id: string;
  title: string;
}

interface LegalLayoutProps {
  title: string;
  subtitle: string;
  protocolCode: string;
  lastUpdated: string;
  activeSlug: 'terms' | 'privacy' | 'dpa' | 'security' | 'cookie';
  tableOfContents: TocItem[];
  children: React.ReactNode;
}

const LEGAL_TABS = [
  { slug: 'terms', href: '/terms', label: 'Terms of Service', icon: FileText },
  { slug: 'privacy', href: '/privacy', label: 'Privacy Policy', icon: Lock },
  { slug: 'dpa', href: '/dpa', label: 'Data Processing Addendum', icon: Database },
  { slug: 'security', href: '/security', label: 'Security Policy', icon: Shield },
  { slug: 'cookie', href: '/cookie-policy', label: 'Cookie Policy', icon: Cookie },
];

export default function LegalLayout({
  title,
  subtitle,
  protocolCode,
  lastUpdated,
  activeSlug,
  tableOfContents,
  children
}: LegalLayoutProps) {
  const [activeSection, setActiveSection] = useState<string>(tableOfContents[0]?.id || '');

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 200;
      for (let i = tableOfContents.length - 1; i >= 0; i--) {
        const el = document.getElementById(tableOfContents[i].id);
        if (el && el.offsetTop <= scrollPosition) {
          setActiveSection(tableOfContents[i].id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [tableOfContents]);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] font-sans selection:bg-[#111111] selection:text-white pb-24">
      {/* Top Banner */}
      <section className="border-b border-[#E5E7EB] bg-white pt-12 pb-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  Secrooq Ltd. Governance
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200">
                  {protocolCode}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200">
                  UK &amp; EU Binding
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#111111] uppercase font-sans mb-3">
                {title}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-sans max-w-2xl">
                {subtitle}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={handlePrint}
                className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white text-slate-700 hover:text-black hover:border-slate-400 text-xs font-mono font-semibold transition flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>

          {/* Quick Tab Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-t border-[#F3F4F6] pt-4">
            {LEGAL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.slug === activeSlug;
              return (
                <Link
                  key={tab.slug}
                  href={tab.href}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-semibold whitespace-nowrap transition flex items-center gap-2 border ${
                    isActive
                      ? 'bg-[#111111] text-white border-[#111111] shadow-xs'
                      : 'bg-white text-slate-600 border-[#E5E7EB] hover:text-black hover:border-slate-300'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-6 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Table of Contents Sticky Sidebar */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-24 bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F3F4F6]">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                  Document Index
                </h4>
                <span className="text-[10px] font-mono text-slate-500">
                  {tableOfContents.length} Sections
                </span>
              </div>
              <nav className="space-y-1 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
                {tableOfContents.map((item, index) => {
                  const isActive = activeSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`block py-1.5 px-2.5 rounded-lg text-xs font-medium transition leading-snug ${
                        isActive
                          ? 'bg-slate-100 text-[#111111] font-semibold border-l-2 border-[#111111] pl-2'
                          : 'text-slate-600 hover:text-[#111111] hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-[10px] font-mono text-slate-500 mr-1.5">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      {item.title}
                    </a>
                  );
                })}
              </nav>

              <div className="mt-6 pt-4 border-t border-[#F3F4F6] text-[11px] font-mono text-slate-500 space-y-1.5">
                <div>Entity: Secrooq Ltd.</div>
                <div>Jurisdiction: England &amp; Wales</div>
                <div>Updated: {lastUpdated}</div>
              </div>
            </div>
          </aside>

          {/* Legal Document Articles */}
          <main className="lg:col-span-9 bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-10 shadow-xs">
            {children}

            {/* Document Signature & Official Registry Footer */}
            <div className="mt-16 pt-8 border-t border-[#E5E7EB] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs font-mono text-slate-600">
              <div>
                <p className="font-bold text-[#111111]">Secrooq Ltd. (Company Registered in England &amp; Wales) • 128 City Road, London, UK</p>
                <div className="mt-1 flex items-center gap-2">
                  <span>Governing Law: England and Wales •</span>
                  <ProtectedEmail type="secrooq" label="DPO & Corporate" />
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Active Legal Standard v2026.11
              </div>
            </div>
          </main>

        </div>
      </div>
    </div>
  );
}
