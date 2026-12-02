import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  Shield,
  ArrowRight,
  Lock,
  Mail,
  KeyRound,
  Database,
  Calendar,
  Check,
  EyeOff,
  Flame,
  Cpu,
  Layers,
  Users,
  Video,
  Clock,
  Briefcase,
  CheckCircle2,
  FileText,
  CheckSquare,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  ServerOff,
  Zap,
  Globe2,
  ChevronRight
} from "lucide-react";
import SovereignNewsletterBanner from "@/components/SovereignNewsletterBanner";
import HomeProductsShowcase from "@/components/HomeProductsShowcase";
import { getDb } from "@/lib/db";
import { getCmsPublicBundle, getHomePageCmsRow } from "@/lib/cmsDb";
import { DEFAULT_HOME_SECTIONS, type HomePageSections } from "@/lib/cmsPageCatalog";
import { safeJsonParseArray } from "@/lib/cmsScoring";

export const runtime = 'nodejs';
export const dynamic = "force-dynamic";

async function loadHomePageCms() {
  try {
    const db = getDb();
    const row = await Promise.race([
      getHomePageCmsRow(db),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    return row || null;
  } catch {
    return null;
  }
}

function parseHomeSections(raw: any): HomePageSections {
  let parsed: Record<string, any> = {};
  if (typeof raw === "string" && raw.trim()) {
    try {
      parsed = JSON.parse(raw);
    } catch {}
  } else if (raw && typeof raw === "object") {
    parsed = raw;
  }
  return {
    ...DEFAULT_HOME_SECTIONS,
    ...parsed,
    featureBoxes:
      Array.isArray(parsed.featureBoxes) && parsed.featureBoxes.length === 4
        ? parsed.featureBoxes.map((b: any, i: number) => ({
            title: String(b?.title || DEFAULT_HOME_SECTIONS.featureBoxes[i].title),
            desc: String(b?.desc || DEFAULT_HOME_SECTIONS.featureBoxes[i].desc),
          }))
        : DEFAULT_HOME_SECTIONS.featureBoxes,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadHomePageCms();
  const title =
    page?.meta_title ||
    "StealthRelay — Confidential Zero Trace Workspace | For work you can't leak.";
  const description =
    page?.meta_description ||
    "The private workspace AI can't read. No AI training. No AI snooping. No Copilot scanning your files. Email, files, passwords, meetings and deals — encrypted, no logs, burned when done.";
  const kwList = [
    page?.focus_keyword,
    ...(page?.secondary_keywords ? String(page.secondary_keywords).split(",") : []),
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  return {
    title,
    description,
    keywords:
      kwList.length > 0
        ? kwList
        : [
            "StealthRelay",
            "confidential zero trace workspace",
            "private workspace AI cannot read",
            "no AI training no logs",
            "self destructing messages and files",
            "zero knowledge encrypted vault",
            "passkey passwordless login",
            "disposable email alias masking",
            "burn on read encryption",
          ],
    alternates: {
      canonical: page?.canonical_url || "https://stealthrelay.com",
    },
    robots: Number(page?.noindex) === 1 ? { index: false, follow: false } : undefined,
    openGraph: {
      title: page?.og_title || title,
      description: page?.og_description || description,
      images: page?.og_image ? [{ url: page.og_image }] : undefined,
    },
  };
}

export default async function HomePage() {
  const cmsHome = await loadHomePageCms();
  const sections = parseHomeSections(cmsHome?.sections_json);
  const cmsFaqs = safeJsonParseArray<{ q: string; a: string }>(cmsHome?.aeo_faqs_json).filter(
    (f) => f?.q && f?.a
  );
  const faqs =
    cmsFaqs.length > 0
      ? cmsFaqs
      : [
          {
            q: 'What does "Zero Trace Workspace" mean?',
            a: "It means once you finish your work or close your session, there is no history, no logs, and no leftover files on any server. Everything is locked on your device with keys only you have, and self-destructing links burn into dust immediately.",
          },
          {
            q: "Can AI models or web crawlers train on my documents?",
            a: "No. Never. Before any file or note is synchronized, it is encrypted on your computer with AES-256. Even if an AI crawler scanned our servers, it would only see random scrambled letters that can never be decrypted.",
          },
          {
            q: "What happens when someone opens a burn-after-reading secret?",
            a: "The instant the recipient opens the link, the encrypted payload is downloaded to their browser, decrypted once, and immediately erased from the server. Refreshing the page results in a permanent 404.",
          },
          {
            q: "Why are Passkeys safer than traditional passwords?",
            a: "Passwords can be stolen, guessed, or intercepted by hackers. Passkeys use your device's built-in biometric security chip (like Apple Face ID or Windows Hello). There is no password stored on any server for anyone to steal.",
          },
          {
            q: "Can StealthRelay or government agencies decrypt my files?",
            a: "No. StealthRelay is built on zero-knowledge architecture. Your encryption key is created and held only on your device. We do not hold a master key, a backdoor, or a recovery method to unlock your data.",
          },
        ];

  const privacyTrustPartners = [
    "SIGNAL",
    "PROTON",
    "MULLVAD VPN",
    "DUCKDUCKGO",
    "BRAVE",
    "BITWARDEN",
    "TOR PROJECT",
    "TUTA",
    "ELECTRONIC FRONTIER FOUNDATION",
    "TREZOR",
    "IVPN"
  ];

  const heroBoxIcons = [ServerOff, Flame, Cpu, KeyRound];
  const heroBoxIconColors = [
    "text-slate-800",
    "text-amber-600",
    "text-indigo-600",
    "text-emerald-600",
  ];

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-14 sm:pt-20 sm:pb-20 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
          {/* Sovereign Security Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-semibold tracking-wider uppercase mb-6 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{sections.pillText}</span>
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#111111] leading-tight mb-4 text-center">
            <span className="block">{sections.h1Line1}</span>
            <span className="block mt-1 sm:mt-2 text-2xl sm:text-4xl md:text-5xl font-bold text-[#111111]">
              {sections.h1Line2}
            </span>
          </h1>

          {/* Sub-Tagline - Strictly 1 Line */}
          <p className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#111111] tracking-tight mb-4 whitespace-normal md:whitespace-nowrap max-w-4xl mx-auto">
            &ldquo;{sections.subTagline}&rdquo;
          </p>

          {/* Broader 2-line explanation */}
          <p className="text-base sm:text-lg md:text-[19px] text-slate-600 max-w-4xl mx-auto leading-relaxed font-normal mb-8">
            {sections.description}
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-10">
            <Link
              href={sections.primaryCtaHref || "/login"}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#111111] hover:bg-black text-white font-medium text-sm transition shadow-sm cursor-pointer"
            >
              <span>{sections.primaryCtaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={sections.secondaryCtaHref || "#all-products"}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white hover:bg-[#FAF8F5] text-slate-700 border border-[#E5E7EB] font-medium text-sm transition shadow-2xs cursor-pointer"
            >
              <Layers className="w-4 h-4 text-slate-500" />
              <span>{sections.secondaryCtaLabel}</span>
            </a>
          </div>

          {/* Trust Guarantees Row with strictly 1-line titles and 3-line descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto pt-8 border-t border-[#F3F4F6] text-left">
            {sections.featureBoxes.map((box, idx) => {
              const IconComp = heroBoxIcons[idx] || ShieldCheck;
              const iconColor = heroBoxIconColors[idx] || "text-slate-800";
              return (
                <div
                  key={idx}
                  className="p-5 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#E8E5DC] shadow-2xs hover:border-[#111111] transition duration-200"
                >
                  <div className="flex items-center gap-2.5 font-bold text-sm sm:text-[15px] text-[#111111] mb-2.5">
                    <IconComp className={`w-4.5 h-4.5 ${iconColor} shrink-0`} />
                    <span className="whitespace-nowrap">{box.title}</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    {box.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. TRUSTED BY PRIVACY LEADERS (TEXT-ONLY SCROLLING TICKER FROM LEFT TO RIGHT) */}
      <section className="py-5 border-b border-[#E5E7EB] bg-[#FAF8F5] overflow-hidden select-none">
        <div className="max-w-6xl mx-auto px-4 mb-2 text-center">
          <p className="text-[11px] font-mono uppercase tracking-widest text-slate-500 font-bold">
            {sections.marqueeLabel}
          </p>
        </div>
        <div className="relative w-full overflow-hidden">
          <div className="animate-marquee-ltr flex items-center gap-10 whitespace-nowrap py-1">
            {/* First sequence */}
            {privacyTrustPartners.concat(privacyTrustPartners).map((name, idx) => (
              <div key={idx} className="flex items-center gap-10">
                <span className="font-mono text-xs sm:text-sm font-bold tracking-wider text-slate-700 hover:text-black transition">
                  {name}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ONE UNIFIED CONFIDENTIAL WORKSPACE (PLACED IMMEDIATELY AFTER HERO & TRUST TICKER) */}
      <section id="suite-overview" className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-semibold uppercase tracking-wider mb-3 shadow-2xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{sections.cockpitBadge}</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              {sections.cockpitTitle}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed max-w-2xl mx-auto">
              {sections.cockpitDescription}
            </p>
          </div>

          {/* BACKEND 16 WORKSPACES SHOWCASE IN WHITE CREAM COLOR */}
          <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-4 sm:p-7 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-[#E8E5DC] gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                  {sections.cockpitBarTitle}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
                <span>NIST FIPS 203 ML-KEM-768</span>
                <span>•</span>
                <span>GF(2^8) Shamir SSS</span>
              </div>
            </div>
            <div className="relative rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white shadow-2xs">
              <Image
                src="/screenshots/sovereign_suite_16_overview.webp"
                alt="StealthRelay Sovereign Worksuite Overview showing unified encrypted dashboard"
                width={1440}
                height={900}
                sizes="(max-width: 1200px) 100vw, 1152px"
                className="w-full h-auto object-cover rounded-2xl"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. TWO DEDICATED SOVEREIGN WORKSPACES */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-semibold uppercase tracking-wider mb-3">
              <Layers className="w-3.5 h-3.5 text-slate-700" />
              <span>{sections.workspacesBadge}</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              {sections.workspacesTitle}
            </h2>
            <p className="text-base text-slate-600 mt-3 leading-relaxed">
              {sections.workspacesDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* WORKSPACE 1: EXECUTIVE SOVEREIGN ENCLAVE */}
            <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-6 sm:p-8 flex flex-col justify-between hover:border-black/30 transition shadow-xs">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-sm">
                      W1
                    </div>
                    <div>
                      <h3 className="font-extrabold text-xl text-[#111111] tracking-tight">
                        {sections.workspace1Title}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                        {sections.workspace1Tagline}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                    PQC ENCLAVE ARMED
                  </span>
                </div>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
                  {sections.workspace1Description}
                </p>

                <div className="space-y-3.5 mb-8">
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <Mail className="w-4.5 h-4.5 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">Disposable Email Alias Shielding</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Generate on-demand email masks. Switch off compromised masks with one click.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <KeyRound className="w-4.5 h-4.5 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">Biometric Zero-Knowledge Password Vault</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Argon2id client-sealed passwords &amp; 2FA authenticator seeds decrypted only in RAM.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <Database className="w-4.5 h-4.5 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">Multi-Cloud Sharded Storage</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Files split into Shamir 2-of-3 fragments across independent cloud providers.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8E5DC] flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono text-slate-500 font-medium">Relay • Pass • Vault • Writer • Sheet • Canvas</span>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                >
                  <span>Launch Executive Enclave</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* WORKSPACE 2: HIGH-STAKES TRANSACTION & DEAL ENCLAVE */}
            <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-3xl p-6 sm:p-8 flex flex-col justify-between hover:border-black/30 transition shadow-xs">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-sm">
                      W2
                    </div>
                    <div>
                      <h3 className="font-extrabold text-xl text-[#111111] tracking-tight">
                        {sections.workspace2Title}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                        {sections.workspace2Tagline}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                    ZERO SERVER RETENTION
                  </span>
                </div>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
                  {sections.workspace2Description}
                </p>

                <div className="space-y-3.5 mb-8">
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <Flame className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">Auto-Burn Ephemeral Secret Links</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Contracts and financial models purge permanently from RAM upon initial read.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <Video className="w-4.5 h-4.5 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">P2P Video Without Server Recording</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Direct WebRTC audio/video connections bypass cloud servers and AI transcription bots.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 p-3.5 bg-white rounded-xl border border-[#E5E2D9]">
                    <Briefcase className="w-4.5 h-4.5 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-[#111111]">Zero-Leak CRM Deal Pipeline</div>
                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Track deal terms and counterparty negotiations with encrypted client metadata.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E8E5DC] flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono text-slate-500 font-medium">Vanish • Meeting • Chat • CRM • Sign</span>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                >
                  <span>Launch Deal Enclave</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. CATEGORIZED 16-PRODUCT SOVEREIGN SUITE */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-semibold uppercase tracking-wider mb-3 shadow-2xs">
              <Cpu className="w-3.5 h-3.5 text-slate-700" />
              <span>{sections.suiteBadge}</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              {sections.suiteTitle}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed max-w-2xl mx-auto">
              {sections.suiteDescription}
            </p>
          </div>

          <HomeProductsShowcase />
        </div>
      </section>

      {/* 6. CRYPTOGRAPHIC ARCHITECTURE (PLAIN ENGLISH & ENLARGED TEXT) */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-[#FCFCFA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-xs font-semibold uppercase tracking-wider mb-3">
              <Cpu className="w-4 h-4 text-slate-700" />
              <span>{sections.archBadge}</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              {sections.archTitle}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 leading-relaxed max-w-2xl mx-auto">
              {sections.archDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {/* CARD 1: POST-QUANTUM CRYPTOGRAPHY */}
            <div className="p-6 sm:p-7 bg-[#FAF8F5] rounded-2xl border border-[#E8E5DC] shadow-2xs hover:border-[#111111] transition-all duration-200 flex flex-col justify-between h-full">
              <div>
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center mb-5 shadow-2xs">
                  <Lock className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-bold text-base sm:text-lg text-[#111111] mb-4 tracking-tight leading-snug">
                  Post-Quantum Cryptography
                </h3>
                <ol className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      1
                    </span>
                    <span className="flex-1">NIST FIPS 203 ML-KEM-768 lattice encryption algorithms.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      2
                    </span>
                    <span className="flex-1">Guarantees unbreakable secrecy against future quantum attacks.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      3
                    </span>
                    <span className="flex-1">Completely eliminates harvest-now, decrypt-later threats.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      4
                    </span>
                    <span className="flex-1">Your confidential communications remain secure for decades.</span>
                  </li>
                </ol>
              </div>
            </div>

            {/* CARD 2: RAM-ONLY AUTO-BURN */}
            <div className="p-6 sm:p-7 bg-[#FAF8F5] rounded-2xl border border-[#E8E5DC] shadow-2xs hover:border-[#111111] transition-all duration-200 flex flex-col justify-between h-full">
              <div>
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center mb-5 shadow-2xs">
                  <Flame className="w-5 h-5 text-amber-500" />
                </div>
                <h3 className="font-bold text-base sm:text-lg text-[#111111] mb-4 tracking-tight leading-snug">
                  RAM-Only Auto-Burn
                </h3>
                <ol className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      1
                    </span>
                    <span className="flex-1">Data resides purely in volatile memory while actively read.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      2
                    </span>
                    <span className="flex-1">Zero logs or plaintext records ever touch physical disks.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      3
                    </span>
                    <span className="flex-1">Instant cryptographic shredding upon session termination.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      4
                    </span>
                    <span className="flex-1">Leaves absolutely no forensic artifacts on server hardware.</span>
                  </li>
                </ol>
              </div>
            </div>

            {/* CARD 3: GF(2^8) SHAMIR SHARDING */}
            <div className="p-6 sm:p-7 bg-[#FAF8F5] rounded-2xl border border-[#E8E5DC] shadow-2xs hover:border-[#111111] transition-all duration-200 flex flex-col justify-between h-full">
              <div>
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center mb-5 shadow-2xs">
                  <Layers className="w-5 h-5 text-indigo-400" />
                </div>
                <h3 className="font-bold text-base sm:text-lg text-[#111111] mb-4 tracking-tight leading-snug">
                  GF(2^8) Shamir Sharding
                </h3>
                <ol className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      1
                    </span>
                    <span className="flex-1">Encrypted payloads split into mathematical polynomial pieces.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      2
                    </span>
                    <span className="flex-1">Dispersed across independent, uncoordinated cloud nodes.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      3
                    </span>
                    <span className="flex-1">No single cloud provider possesses enough shards to rebuild.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      4
                    </span>
                    <span className="flex-1">Restoration strictly requires your sovereign private key.</span>
                  </li>
                </ol>
              </div>
            </div>

            {/* CARD 4: FIDO2 PASSKEY IDENTITY */}
            <div className="p-6 sm:p-7 bg-[#FAF8F5] rounded-2xl border border-[#E8E5DC] shadow-2xs hover:border-[#111111] transition-all duration-200 flex flex-col justify-between h-full">
              <div>
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center mb-5 shadow-2xs">
                  <KeyRound className="w-5 h-5 text-emerald-400" />
                </div>
                <h3 className="font-bold text-base sm:text-lg text-[#111111] mb-4 tracking-tight leading-snug">
                  FIDO2 Passkey Identity
                </h3>
                <ol className="space-y-3">
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      1
                    </span>
                    <span className="flex-1">Hardware-bound biometrics (Touch ID & Face ID) authenticate.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      2
                    </span>
                    <span className="flex-1">Eliminates master passwords and credential theft entirely.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      3
                    </span>
                    <span className="flex-1">Prevents phishing, keylogging, and server database leaks.</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal">
                    <span className="shrink-0 w-5 h-5 rounded-md bg-white border border-[#E5E2D9] text-[#111111] font-mono text-[11px] font-bold flex items-center justify-center mt-0.5 shadow-2xs">
                      4
                    </span>
                    <span className="flex-1">Private cryptographic seeds never leave your physical device.</span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. CHILD-FRIENDLY PLAIN-ENGLISH FAQ (ENLARGED HIGH-LEGIBILITY FONTS) */}
      <section className="py-16 sm:py-24 border-b border-[#E5E7EB] bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#111111] tracking-tight">
              {sections.faqTitle}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 mt-3 max-w-xl mx-auto">
              {sections.faqDescription}
            </p>
          </div>

          <div className="space-y-5">
            {faqs.map((item, idx) => (
              <div
                key={idx}
                className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl p-7 sm:p-8 shadow-2xs hover:border-[#111111] transition duration-200"
              >
                <h3 className="font-bold text-lg sm:text-xl text-[#111111] mb-2.5 leading-snug">
                  {item.q}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. SOVEREIGN NEWSLETTER & SECURITY BULLETINS (x.ai style) */}
      <SovereignNewsletterBanner
        category="POST-QUANTUM INTEL // ZERO TRACKING"
        title="Subscribe to Security Bulletins"
        description="Receive zero-day vulnerability disclosures, post-quantum cryptography advisories, and sovereign workspace releases. Delivered directly to your inbox with zero tracking."
        pricingLink={{ href: "/pricing", label: "Explore Pricing & Plans" }}
      />
    </div>
  );
}
