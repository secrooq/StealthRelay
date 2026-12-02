'use client';

import React, { useMemo, useRef, useState } from 'react';
import { X, Copy, ExternalLink, Check, Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  slug: string;
}

export default function ShareModal({ isOpen, onClose, eventTitle, slug }: ShareModalProps) {
  const [activeTab, setActiveTab] = useState<'direct' | 'onetime' | 'embed'>('direct');
  const [copied, setCopied] = useState<string | null>(null);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const oneTimeToken = useMemo(() => {
    const rand = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).substring(2, 14);
    return `otl_${rand}`;
  }, [slug, isOpen]);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stealthrelay.com';
  const fullUrl = `${origin}/book/${slug}`;
  const oneTimeUrl = `${fullUrl}?single_use=${oneTimeToken}`;
  const embedCode = `<iframe src="${fullUrl}?embed=true" width="100%" height="700" frameborder="0"></iframe>`;

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2500);
  };

  const handleDownloadQr = () => {
    const svgEl = qrContainerRef.current?.querySelector('svg');
    if (!svgEl) {
      copyToClipboard(fullUrl, 'qr');
      return;
    }
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-booking-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-neutral-200 w-full max-w-lg overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 tracking-tight">Share - {eventTitle}</h2>
            <p className="text-[11px] text-neutral-500 font-mono">Zero-Knowledge Public Appointment Link</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-6">
          {/* Main Booking URL */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                readOnly
                value={fullUrl}
                className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs font-mono text-neutral-800 pr-4 focus:outline-hidden"
              />
            </div>
            <button
              onClick={() => copyToClipboard(fullUrl, 'main')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
            >
              {copied === 'main' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied === 'main' ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              href={`/book/${slug}`}
              target="_blank"
              rel="noreferrer"
              className="p-2 border border-neutral-200 text-neutral-700 hover:bg-neutral-50 rounded-xl transition"
              title="Open public booking page"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* QR Code Card */}
          <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex items-center gap-5">
            <div
              ref={qrContainerRef}
              className="w-24 h-24 bg-white p-2 border border-neutral-200 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
            >
              <QRCodeSVG value={fullUrl} size={80} level="M" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-800 leading-snug">
                Scan this QR code to open the booking page instantly on any device.
              </p>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-900 hover:text-black underline underline-offset-4 decoration-neutral-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download QR</span>
              </button>
            </div>
          </div>

          {/* Sub-tabs: Direct Link, One-Time Link, Embed as Widget */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 border-b border-neutral-200">
              <button
                type="button"
                onClick={() => setActiveTab('direct')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition -mb-px cursor-pointer ${
                  activeTab === 'direct'
                    ? 'border-neutral-900 text-neutral-900'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Direct Link
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('onetime')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition -mb-px cursor-pointer ${
                  activeTab === 'onetime'
                    ? 'border-neutral-900 text-neutral-900'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                One-Time Link
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('embed')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition -mb-px cursor-pointer ${
                  activeTab === 'embed'
                    ? 'border-neutral-900 text-neutral-900'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Embed as Widget
              </button>
            </div>

            {activeTab === 'direct' && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  readOnly
                  value={fullUrl}
                  className="flex-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs font-mono text-neutral-700"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(fullUrl, 'direct')}
                  className="p-2 border border-neutral-200 text-neutral-700 hover:bg-neutral-100 rounded-xl transition cursor-pointer"
                  title="Copy Direct Link"
                >
                  {copied === 'direct' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            )}

            {activeTab === 'onetime' && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-neutral-500">
                  Single-use booking link that invalidates after one completed booking.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={oneTimeUrl}
                    className="flex-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs font-mono text-neutral-700"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(oneTimeUrl, 'otl')}
                    className="p-2 border border-neutral-200 text-neutral-700 hover:bg-neutral-100 rounded-xl transition cursor-pointer"
                    title="Copy One-Time Link"
                  >
                    {copied === 'otl' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'embed' && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-neutral-500">
                  Paste this responsive HTML snippet into your website or customer portal:
                </p>
                <div className="relative">
                  <textarea
                    rows={2}
                    readOnly
                    value={embedCode}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 text-[11px] font-mono text-neutral-700 resize-none focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(embedCode, 'embed')}
                    className="absolute top-2 right-2 p-1.5 bg-white border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-100 shadow-xs cursor-pointer"
                    title="Copy Embed Code"
                  >
                    {copied === 'embed' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-neutral-100 bg-neutral-50/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
