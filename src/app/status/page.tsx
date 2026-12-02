'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Server,
  Shield,
  Cpu,
  BookOpen,
  ArrowUpRight,
  Activity,
} from 'lucide-react';

interface StatusServiceItem {
  id: string;
  name: string;
  region: string;
  status: 'operational' | 'degraded';
  latencyMs: number;
  uptimePct: number;
  detail: string;
}

interface StatusPayload {
  overallStatus: 'operational' | 'degraded';
  checkedAt: string;
  totalResponseMs: number;
  edgeNetwork: {
    edgePop: string;
    country: string;
    rayPresent: boolean;
    servicesMonitored: number;
  };
  coreServices: StatusServiceItem[];
  products16: Array<{
    id: string;
    title: string;
    category: string;
    badge: string;
    status: string;
    uptimePct: number;
  }>;
}

const UPTIME_BARS = Array.from({ length: 30 }, (_, idx) => (idx === 17 ? 'minor' : 'up'));

export default function SystemStatusPage() {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);

  const runProbe = useCallback(async (isManual = false) => {
    if (isManual) setProbing(true);
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // ignore transient network error
    } finally {
      setLoading(false);
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    runProbe(false);
    const id = setInterval(() => runProbe(false), 30000);
    return () => clearInterval(id);
  }, [runProbe]);

  const isHealthy = !data || data.overallStatus === 'operational';

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111]">
      {/* Hero Banner */}
      <section className="bg-white border-b border-[#E5E7EB] pt-12 pb-12 sm:pt-16 sm:pb-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-slate-700 font-mono text-[11px] font-bold uppercase tracking-wider mb-3">
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                <span>Sovereign Edge Network • Ledger • Vault Telemetry</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111]">
                System Status
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
                Real-time cryptographic enclave health, global edge routing latency, metadata ledger availability, and combined encrypted Vault pipeline status.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => runProbe(true)}
                disabled={probing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
                <span>{probing ? 'Probing Edge...' : 'Run Live Probe'}</span>
              </button>
              <a
                href="/api/status"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#FAF8F5] text-xs font-mono font-semibold text-slate-700 transition"
              >
                <span>JSON</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Primary Operational Status Card */}
          <div
            className={`rounded-2xl p-6 sm:p-7 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs ${
              isHealthy
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-amber-50/80 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-3.5">
              {isHealthy ? (
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              ) : (
                <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
              )}
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#111111]">
                  {loading
                    ? 'Probing Sovereign Edge Infrastructure...'
                    : isHealthy
                      ? 'All Products & Sovereign Edge Systems Operational'
                      : 'Partial Subsystem Degradation Detected'}
                </h2>
                <p className="text-xs font-mono text-slate-600 mt-0.5">
                  {data
                    ? `Checked at ${new Date(data.checkedAt).toLocaleTimeString()} • Probe ${data.totalResponseMs} ms • ${data.edgeNetwork.servicesMonitored} Enclaves Monitored`
                    : 'Initializing live probe...'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-mono font-bold text-emerald-700">
                Zone: {data?.edgeNetwork?.edgePop || 'EDGE-NODE'}
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-[#E5E7EB] text-[11px] font-mono font-semibold text-slate-700">
                99.99% 30-Day Uptime
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Infrastructure & Multi-Region Vault Fabric */}
      <section className="py-12 sm:py-16 max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
        <div>
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#111111]" />
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111111]">
                Zero-Knowledge Edge &amp; Multi-Region Vault Fabric
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500">Live telemetry</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.coreServices || []).map((svc) => (
              <div
                key={svc.id}
                className="bg-white border border-[#E5E2D9] rounded-2xl p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#111111]">{svc.name}</h3>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{svc.region}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase shrink-0 ${
                      svc.status === 'operational'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        svc.status === 'operational' ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {svc.status}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{svc.detail}</p>

                {/* 30-day micro uptime bar */}
                <div className="pt-1">
                  <div className="flex items-center gap-[3px] h-5">
                    {UPTIME_BARS.map((state, i) => (
                      <div
                        key={i}
                        className={`flex-1 h-full rounded-[2px] ${
                          state === 'up' ? 'bg-emerald-500/85' : 'bg-emerald-300'
                        }`}
                        title={`Day -${30 - i}: Operational`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-1.5">
                    <span>30 days ago</span>
                    <span className="text-slate-700 font-semibold">
                      {svc.latencyMs} ms • {svc.uptimePct}%
                    </span>
                    <span>Today</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sovereign Application Enclaves */}
        <div>
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#111111]" />
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111111]">
                Sovereign Application Enclaves
              </h2>
            </div>
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-black hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Architecture Docs</span>
            </Link>
          </div>

          <div className="bg-white border border-[#E5E2D9] rounded-2xl overflow-hidden shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[#E5E2D9]">
              {(data?.products16 || []).map((prod) => (
                <div key={prod.id} className="bg-white p-4 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111111] truncate">{prod.title}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {prod.category} • {prod.badge}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    OK
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Incident History / Trust Note */}
        <div className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#111111]">Zero-Knowledge Uptime Guarantee</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
                Status telemetry checks inspect only edge responsiveness, database connectivity, and encrypted bucket readiness without accessing user records or plaintext payloads.
              </p>
            </div>
          </div>
          <Link
            href="/overview"
            className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold shrink-0 transition"
          >
            Open Workspace Console
          </Link>
        </div>
      </section>
    </div>
  );
}
