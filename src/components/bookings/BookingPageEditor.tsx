'use client';

import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  Code,
  Monitor,
  Smartphone,
  Upload,
  Clock,
  Globe,
  ExternalLink,
  X,
  ShieldCheck,
  Plus,
  Trash2,
} from 'lucide-react';
import type { BookingEventTypePayload } from '@/lib/bookingsCrypto';
import { saveToStealthVault, loadFromStealthVault } from '@/lib/vaultStorage';

export interface MainBookingPageConfig {
  id?: string;
  name?: string;
  profileImageUrl: string;
  companyLogoUrl: string;
  faviconUrl: string;
  removeBranding: boolean;
  pageColor: string;
  customSlug: string;
  disabled: boolean;
}

export interface BookingPageDesignPreset extends MainBookingPageConfig {
  id: string;
  name: string;
}

export const BOOKING_DESIGNS_STORAGE_KEY = 'stealth_booking_designs_v1';
const STORAGE_KEY = 'stealth_main_booking_page_v1';

interface BookingPageEditorProps {
  eventTypes: BookingEventTypePayload[];
  onCreateMeetingType: () => void;
  onEditMeetingType: (evt: BookingEventTypePayload) => void;
  onToast: (msg: string) => void;
}

const COLOR_SWATCHES = ['#6366F1', '#2563EB', '#059669', '#111111', '#D97706', '#E11D48', '#8B5CF6'];

function createDefaultDesign(): BookingPageDesignPreset {
  return {
    id: 'design-default',
    name: 'Default Brand Design',
    profileImageUrl: '',
    companyLogoUrl: '',
    faviconUrl: '',
    removeBranding: false,
    pageColor: '#6366F1',
    customSlug: 'my-booking-page',
    disabled: false,
  };
}

export default function BookingPageEditor({
  eventTypes,
  onCreateMeetingType,
  onEditMeetingType,
  onToast,
}: BookingPageEditorProps) {
  const [designs, setDesigns] = useState<BookingPageDesignPreset[]>(() => {
    if (typeof window === 'undefined') return [createDefaultDesign()];
    try {
      const rawList = localStorage.getItem(BOOKING_DESIGNS_STORAGE_KEY);
      if (rawList) {
        const parsed = JSON.parse(rawList);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const rawSingle = localStorage.getItem(STORAGE_KEY);
      if (rawSingle) {
        return [{ ...createDefaultDesign(), ...JSON.parse(rawSingle), id: 'design-default', name: 'Default Brand Design' }];
      }
    } catch {}
    return [createDefaultDesign()];
  });

  const [selectedDesignId, setSelectedDesignId] = useState<string>(() => designs[0]?.id || 'design-default');
  const [previewEventId, setPreviewEventId] = useState<string>('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const config = designs.find((d) => d.id === selectedDesignId) || designs[0];
  const activePreviewEvent =
    eventTypes.find((e) => e.id === previewEventId) || eventTypes[0] || null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stealthrelay.com';
  const targetSlug = activePreviewEvent?.slug || config?.customSlug || 'my-booking-page';
  const publicUrl = `${origin}/book/${targetSlug}`;

  const updateActiveDesign = (patch: Partial<BookingPageDesignPreset>) => {
    if (!config) return;
    setDesigns((prev) =>
      prev.map((d) => (d.id === config.id ? { ...d, ...patch } : d))
    );
  };

  const handleCreateDesign = () => {
    const nextDesign: BookingPageDesignPreset = {
      ...createDefaultDesign(),
      id: `design-${Date.now()}`,
      name: `Custom Design ${designs.length + 1}`,
      profileImageUrl: '',
      companyLogoUrl: '',
      faviconUrl: '',
    };
    setDesigns((prev) => [...prev, nextDesign]);
    setSelectedDesignId(nextDesign.id);
    onToast(`Created "${nextDesign.name}"`);
  };

  const handleDeleteDesign = (id: string) => {
    if (designs.length <= 1) {
      onToast('At least one booking page design is required');
      return;
    }
    const next = designs.filter((d) => d.id !== id);
    setDesigns(next);
    if (selectedDesignId === id && next[0]) {
      setSelectedDesignId(next[0].id);
    }
    onToast('Design deleted');
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'profileImageUrl' | 'companyLogoUrl' | 'faviconUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateActiveDesign({ [field]: reader.result as string });
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    void loadFromStealthVault<BookingPageDesignPreset[]>('bookings', 'designs').then((remote) => {
      if (Array.isArray(remote) && remote.length > 0) {
        setDesigns(remote);
      }
    });
  }, []);

  const syncEditorToLocalStorage = (allDesigns: BookingPageDesignPreset[], activeCfg: BookingPageDesignPreset) => {
    if (typeof window === 'undefined' || !activeCfg) return;
    try {
      localStorage.setItem(BOOKING_DESIGNS_STORAGE_KEY, JSON.stringify(allDesigns));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allDesigns[0] || activeCfg));

      const pagesMap = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
      for (const evt of eventTypes) {
        const assignedDesign =
          allDesigns.find((d) => d.id === (evt as any).designId) || allDesigns[0] || activeCfg;
        pagesMap[evt.slug] = {
          ...(pagesMap[evt.slug] || {}),
          slug: evt.slug,
          title: evt.title,
          headerText: evt.headerText,
          duration: evt.duration,
          locationType: evt.locationType || 'stealth-meet',
          locationAddress: evt.locationAddress || '',
          description: evt.description || '',
          designId: assignedDesign.id,
          color: assignedDesign.pageColor,
          pageColor: assignedDesign.pageColor,
          profileImageUrl: assignedDesign.profileImageUrl,
          companyLogoUrl: assignedDesign.companyLogoUrl,
          faviconUrl: assignedDesign.faviconUrl,
          hideBranding: assignedDesign.removeBranding,
          disabled: assignedDesign.disabled,
          redirectUrl: evt.redirectUrl,
          customQuestions: evt.customQuestions || [],
        };
      }
      localStorage.setItem('stealth_booking_pages_v1', JSON.stringify(pagesMap));
    } catch {}
  };

  useEffect(() => {
    if (config) {
      syncEditorToLocalStorage(designs, config);
    }
  }, [designs, eventTypes]);

  const handleSave = () => {
    if (config) {
      syncEditorToLocalStorage(designs, config);
      void saveToStealthVault('bookings', 'designs', designs);
      onToast(`Saved "${config.name}" to Stealth Vault`);
    }
  };

  if (!config) return null;

  const embedCode = `<iframe src="${publicUrl}?embed=true" style="width:100%;height:700px;border:0;border-radius:16px;" title="Stealth Booking"></iframe>`;
  const previewTitle = activePreviewEvent?.title || '30-Min Consultation';
  const previewDescription = activePreviewEvent?.description || '';
  const previewDuration = activePreviewEvent?.duration || 30;

  const previewSlots = [
    '09:00 am', '09:30 am', '10:00 am', '10:30 am', '11:00 am', '11:30 am',
    '12:00 pm', '12:30 pm', '01:00 pm', '01:30 pm', '02:00 pm', '02:30 pm',
    '03:00 pm', '03:30 pm', '04:00 pm', '04:30 pm', '05:00 pm', '05:30 pm',
  ];

  // November 2026 starts on Sunday (offset 6 for Mon-first grid)
  const novDays = Array.from({ length: 30 }, (_, i) => i + 1);

  return (
    <div className="flex-1 flex flex-col space-y-5 max-w-7xl w-full mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#111111]">Booking Page Editor</h2>
          <p className="text-xs text-neutral-500">
            Create custom booking page designs (brand color, favicon, profile picture &amp; company logo) and assign them to any Meeting Type.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-900 border border-neutral-200 text-xs font-mono hover:bg-neutral-200/70 transition"
          >
            <span className="truncate max-w-[220px]">{publicUrl}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(publicUrl);
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 1800);
              onToast('Booking link copied');
            }}
            className="p-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 cursor-pointer"
            title="Copy booking page link"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowEmbedModal(true)}
            className="p-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 cursor-pointer"
            title="Embed booking page"
          >
            <Code className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Saved Designs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-2xl border border-neutral-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {designs.map((d) => (
            <div key={d.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedDesignId(d.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  d.id === config.id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                <span
                  style={{ backgroundColor: d.pageColor }}
                  className="w-2.5 h-2.5 rounded-full border border-white/60 shrink-0"
                />
                <span>{d.name}</span>
              </button>
              {designs.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteDesign(d.id)}
                  className="ml-1 p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                  title="Delete Design"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCreateDesign}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Design</span>
        </button>
      </div>

      {/* Split-Screen Editor + Full-Page Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Brand Controls */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-neutral-200 p-5 space-y-5 shadow-2xs text-xs">
          {/* Design Name */}
          <div>
            <label className="block text-[11px] font-bold text-neutral-700 mb-1">Design Name</label>
            <input
              type="text"
              value={config.name}
              onChange={(e) => updateActiveDesign({ name: e.target.value })}
              placeholder="e.g. Executive Dark Border"
              className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 font-semibold focus:outline-hidden focus:border-black"
            />
          </div>

          {/* Meeting Type Selector for Preview */}
          <div className="space-y-2 pt-3 border-t border-neutral-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-neutral-900">Meeting Type Preview</h3>
              {activePreviewEvent && (
                <button
                  type="button"
                  onClick={() => onEditMeetingType(activePreviewEvent)}
                  className="text-[11px] font-semibold text-neutral-800 hover:text-black hover:underline cursor-pointer"
                >
                  Edit name &amp; description
                </button>
              )}
            </div>
            {eventTypes.length > 0 ? (
              <select
                value={activePreviewEvent?.id || ''}
                onChange={(e) => setPreviewEventId(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
              >
                {eventTypes.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title} ({evt.duration} min)
                  </option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                onClick={onCreateMeetingType}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-neutral-300 text-neutral-900 font-semibold hover:bg-neutral-50 cursor-pointer"
              >
                + Create a meeting type first
              </button>
            )}
          </div>

          {/* Brand Assets with Visible Thumbnails */}
          <div className="space-y-2.5 pt-3 border-t border-neutral-100">
            <h3 className="text-xs font-bold text-neutral-900">Brand assets</h3>

            {[
              {
                field: 'profileImageUrl' as const,
                label: 'Choose your profile picture',
                hint: 'Recommended: 200 × 200 px (PNG/JPG)',
                value: config.profileImageUrl,
              },
              {
                field: 'companyLogoUrl' as const,
                label: 'Add your company logo',
                hint: 'Recommended: 400 × 120 px (PNG/JPG)',
                value: config.companyLogoUrl,
              },
              {
                field: 'faviconUrl' as const,
                label: 'Add a favicon',
                hint: 'Recommended: 500 × 500 px (PNG/ICO)',
                value: config.faviconUrl,
              },
            ].map((asset) => (
              <div
                key={asset.field}
                className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 font-semibold text-neutral-900 cursor-pointer flex-1 min-w-0">
                    {asset.value ? (
                      <img
                        src={asset.value}
                        alt={asset.label}
                        className="w-9 h-9 rounded-lg object-cover border border-neutral-200 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg border border-dashed border-neutral-300 bg-white flex items-center justify-center shrink-0">
                        <Upload className="w-3.5 h-3.5 text-neutral-600" />
                      </div>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-neutral-900">{asset.label}</span>
                      <span className="block text-[10px] font-normal text-neutral-500">
                        {asset.hint}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, asset.field)}
                    />
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <label className="px-2 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] font-semibold text-neutral-700 cursor-pointer">
                      {asset.value ? 'Change' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e, asset.field)}
                      />
                    </label>
                    {asset.value && (
                      <button
                        type="button"
                        onClick={() => updateActiveDesign({ [asset.field]: '' })}
                        className="p-1 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Remove image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="font-medium text-neutral-700">Remove StealthRelay branding (Pro)</span>
              <input
                type="checkbox"
                checked={config.removeBranding}
                onChange={(e) => updateActiveDesign({ removeBranding: e.target.checked })}
                className="rounded border-neutral-300 text-black focus:ring-black accent-[#111111]"
              />
            </label>
          </div>

          {/* Brand Color (Border & Accent) */}
          <div className="space-y-2 pt-3 border-t border-neutral-100">
            <h3 className="text-xs font-bold text-neutral-900">Brand border color</h3>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateActiveDesign({ pageColor: hex })}
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                    config.pageColor === hex ? 'border-black scale-110 ring-2 ring-neutral-300' : 'border-white shadow-xs'
                  }`}
                />
              ))}
              <input
                type="color"
                value={config.pageColor}
                onChange={(e) => updateActiveDesign({ pageColor: e.target.value })}
                className="w-7 h-7 rounded-lg border border-neutral-200 cursor-pointer p-0.5"
              />
            </div>
          </div>

          {/* Disable toggle */}
          <div className="pt-3 border-t border-neutral-100">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-medium text-neutral-700">Disable booking page</span>
              <input
                type="checkbox"
                checked={config.disabled}
                onChange={(e) => updateActiveDesign({ disabled: e.target.checked })}
                className="rounded border-neutral-300 text-black focus:ring-black accent-[#111111]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full py-2.5 bg-[#111111] hover:bg-black text-white font-bold rounded-xl transition cursor-pointer shadow-xs"
          >
            Save booking page
          </button>
        </div>

        {/* Right: Full-Page Live 3-Column Booking Page Preview */}
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-center gap-1 bg-neutral-100 p-1 rounded-xl w-fit mx-auto border border-neutral-200">
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                previewDevice === 'mobile' ? 'bg-white shadow-xs text-black' : 'text-neutral-500'
              }`}
              title="Mobile Preview"
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                previewDevice === 'desktop' ? 'bg-white shadow-xs text-black' : 'text-neutral-500'
              }`}
              title="Desktop Preview"
            >
              <Monitor className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`mx-auto bg-[#FAF9F5] rounded-2xl border border-neutral-200 shadow-sm overflow-hidden transition-all ${
              previewDevice === 'mobile' ? 'max-w-[380px]' : 'w-full'
            }`}
          >
            {/* Browser Bar */}
            <div className="px-4 py-2 bg-neutral-100 border-b border-neutral-200 flex items-center gap-2">
              <div className="flex gap-1">
                <span className="w-2 h-2 rounded-full bg-neutral-300" />
                <span className="w-2 h-2 rounded-full bg-neutral-300" />
                <span className="w-2 h-2 rounded-full bg-neutral-300" />
              </div>
              <div className="flex-1 bg-white border border-neutral-200 rounded-md px-2.5 py-0.5 text-[10px] font-mono text-neutral-500 truncate text-center">
                {publicUrl}
              </div>
            </div>

            {/* Full 3-Column Preview Canvas matching /book/[slug] */}
            <div className="p-4 sm:p-6 space-y-4">
              {/* Top-left Company Logo + Company Name */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {config.companyLogoUrl && (
                    <img
                      src={config.companyLogoUrl}
                      alt="Company logo"
                      className="h-7 w-auto object-contain shrink-0"
                    />
                  )}
                  <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-wider truncate">
                    {activePreviewEvent?.headerText || 'Stealth Relay • Sovereign Scheduling'}
                  </span>
                </div>
                <span className="text-[9px] font-mono text-neutral-500 bg-white border border-neutral-200 px-2 py-0.5 rounded-full shrink-0">
                  NIST FIPS 203 Encrypted
                </span>
              </div>

              {config.disabled ? (
                <div className="p-8 rounded-2xl bg-white border border-neutral-200 text-center text-xs text-neutral-500">
                  Booking page is currently disabled.
                </div>
              ) : (
                <div
                  style={{ borderColor: config.pageColor }}
                  className={`bg-white rounded-3xl border-2 overflow-hidden grid ${
                    previewDevice === 'mobile' ? 'grid-cols-1 divide-y' : 'grid-cols-12 divide-x'
                  } divide-neutral-200 shadow-xs`}
                >
                  {/* Col 1: Meeting Type Name, Description & Profile */}
                  <div className={`${previewDevice === 'mobile' ? '' : 'col-span-4'} p-5 bg-neutral-50/50 flex flex-col justify-between space-y-6`}>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2.5">
                        {config.profileImageUrl ? (
                          <img
                            src={config.profileImageUrl}
                            alt={previewTitle}
                            className="w-11 h-11 rounded-2xl object-cover border border-neutral-200 shrink-0"
                          />
                        ) : (
                          <div
                            style={{ backgroundColor: config.pageColor }}
                            className="w-11 h-11 rounded-2xl text-white flex items-center justify-center font-bold text-sm shrink-0"
                          >
                            {previewTitle.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <h3 className="text-sm font-bold text-neutral-900 leading-tight">
                          {previewTitle}
                        </h3>
                      </div>
                      {previewDescription && (
                        <p className="text-[11px] text-neutral-600 leading-relaxed">
                          {previewDescription}
                        </p>
                      )}
                      <div className="space-y-1.5 text-[11px] text-neutral-600 pt-1">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-neutral-500" />
                          <span>{previewDuration} mins</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-neutral-500" />
                          <span className="font-mono text-[10px]">Asia/Dhaka</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-neutral-200 rounded-2xl text-[10px] font-mono text-neutral-500 space-y-1">
                      <div className="flex items-center gap-1 font-bold text-neutral-800">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Privacy Safeguard</span>
                      </div>
                      <p className="text-[9px] text-neutral-400">
                        Host calendar entries are mathematically concealed with zero-knowledge busy hashes.
                      </p>
                    </div>
                  </div>

                  {/* Col 2: Full Monthly Calendar Preview + Time Zone */}
                  <div className={`${previewDevice === 'mobile' ? '' : 'col-span-5'} p-5 flex flex-col justify-between space-y-4`}>
                    <div className="space-y-3">
                      <div className="text-xs font-bold text-neutral-900">Select date and time</div>
                      <div className="border border-neutral-200 rounded-2xl p-3 space-y-2.5">
                        <div className="text-[11px] font-bold text-center text-neutral-800">
                          November 2026
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-neutral-400">
                          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                            <span key={i} className="font-semibold">{d}</span>
                          ))}
                          {Array.from({ length: 6 }).map((_, emptyIdx) => (
                            <span key={`e-${emptyIdx}`} />
                          ))}
                          {novDays.map((day) => (
                            <span
                              key={day}
                              className={`py-1 rounded-full ${
                                day === 20
                                  ? 'bg-[#111111] text-white font-bold'
                                  : day < 18
                                  ? 'text-neutral-300'
                                  : 'text-neutral-700 font-medium'
                              }`}
                            >
                              {day}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-neutral-100">
                      <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                        Time Zone
                      </span>
                      <div className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-neutral-800">
                        Asia/Dhaka
                      </div>
                    </div>
                  </div>

                  {/* Col 3: Full Scrollable Time Slots */}
                  <div className={`${previewDevice === 'mobile' ? '' : 'col-span-3'} p-5 space-y-2.5 flex flex-col`}>
                    <div className="border-b border-neutral-100 pb-1.5">
                      <div className="text-[11px] font-bold text-neutral-900">Friday, November 20</div>
                      <span className="text-[9px] text-neutral-400">Click a slot to proceed</span>
                    </div>
                    <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
                      {previewSlots.map((slot, idx) => (
                        <div
                          key={slot}
                          className={`py-1.5 px-2 rounded-xl border text-center text-[10px] font-mono ${
                            idx === 0
                              ? 'bg-[#111111] text-white border-[#111111] font-bold'
                              : 'border-neutral-200 text-neutral-700 bg-white'
                          }`}
                        >
                          {slot}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {!config.removeBranding && (
                <p className="text-[10px] text-neutral-400 text-center pt-1">
                  Powered by Stealth Relay • Zero-Knowledge Sovereignty
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Embed Code Modal */}
      {showEmbedModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="text-sm font-bold text-neutral-900">Embed Booking Page</h3>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-500">
              Paste this iframe snippet into your website to embed your booking page:
            </p>
            <textarea
              readOnly
              rows={4}
              value={embedCode}
              className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl font-mono text-[11px] text-neutral-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(embedCode);
                  setCopiedEmbed(true);
                  setTimeout(() => setCopiedEmbed(false), 1800);
                  onToast('Embed snippet copied');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmbed ? 'Copied' : 'Copy Embed Code'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
