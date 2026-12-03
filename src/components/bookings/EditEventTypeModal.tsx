'use client';

import React, { useState } from 'react';
import { X, Palette, Globe, Sparkles, Image, Check } from 'lucide-react';
import { BookingEventTypePayload, BookingMode, BookingSchedulePayload } from '@/lib/bookingsCrypto';

interface EditEventTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventType: BookingEventTypePayload;
  schedules?: BookingSchedulePayload[];
  onSave: (updated: BookingEventTypePayload) => Promise<void>;
}

export default function EditEventTypeModal({
  isOpen,
  onClose,
  eventType,
  schedules = [],
  onSave
}: EditEventTypeModalProps) {
  const [activeTab, setActiveTab] = useState<'general' | 'appearance'>('general');
  const [title, setTitle] = useState(eventType.title);
  const [slug, setSlug] = useState(eventType.slug);
  const [duration, setDuration] = useState(eventType.duration);
  const [bookingMode, setBookingMode] = useState<BookingMode>(eventType.bookingMode);
  const [description, setDescription] = useState(eventType.description || '');
  const [locationType, setLocationType] = useState(eventType.locationType || 'stealth-meet');
  const [scheduleId, setScheduleId] = useState<string>(eventType.scheduleId || (schedules.find(s => s.isDefault)?.id || (schedules[0]?.id || 'sched-1')));

  // Customization & Appearance
  const [pageColor, setPageColor] = useState(eventType.pageColor || '#FAF9F5');
  const [accentColor, setAccentColor] = useState(eventType.color || '#111111');
  const [headerText, setHeaderText] = useState(eventType.headerText || 'Stealth Relay • Sovereign Scheduling');
  const [footerText, setFooterText] = useState(eventType.footerText || 'Powered by Stealth Relay • Zero-Knowledge Sovereignty');
  const [seoTitle, setSeoTitle] = useState(eventType.seoTitle || eventType.title);
  const [seoDescription, setSeoDescription] = useState(eventType.seoDescription || '');
  const [faviconUrl, setFaviconUrl] = useState(eventType.faviconUrl || '');
  const [profileImageUrl, setProfileImageUrl] = useState(eventType.profileImageUrl || '');
  const [companyLogoUrl, setCompanyLogoUrl] = useState(eventType.companyLogoUrl || '');
  const [hideBranding, setHideBranding] = useState(Boolean(eventType.hideBranding));
  const [backgroundImageUrl, setBackgroundImageUrl] = useState(eventType.backgroundImageUrl || '');
  const [redirectUrl, setRedirectUrl] = useState(eventType.redirectUrl || '');

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanSlug = (slug.trim() || eventType.slug).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)/g, '');
      const updated: BookingEventTypePayload = {
        ...eventType,
        title: title.trim(),
        slug: cleanSlug,
        duration,
        bookingMode,
        scheduleId,
        description: description.trim().slice(0, 200),
        locationType: locationType as any,
        color: accentColor,
        pageColor,
        headerText: headerText.trim(),
        footerText: footerText.trim(),
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim().slice(0, 200),
        faviconUrl: faviconUrl.trim(),
        profileImageUrl,
        companyLogoUrl,
        hideBranding,
        redirectUrl: redirectUrl.trim() || undefined,
        backgroundImageUrl: backgroundImageUrl.trim()
      };
      if (typeof window !== 'undefined') {
        try {
          const existing = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
          existing[cleanSlug] = updated;
          localStorage.setItem('stealth_booking_pages_v1', JSON.stringify(existing));
        } catch {}
      }
      await onSave(updated);
      onClose();
    } catch (err) {
      alert('Failed to update event type');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Edit Booking Page - {eventType.title}</h3>
            <p className="text-[11px] text-neutral-500 font-mono">/book/{eventType.slug}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center border-b border-neutral-200 px-6 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 transition -mb-px cursor-pointer ${
              activeTab === 'general'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
          >
            General Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`py-2.5 px-3 text-xs font-bold border-b-2 transition -mb-px cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'appearance'
                ? 'border-neutral-900 text-neutral-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Page Appearance & SEO</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {activeTab === 'general' ? (
            <>
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min="5"
                    max="480"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value, 10) || 30)}
                    className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Booking Mode</label>
                  <select
                    value={bookingMode}
                    onChange={(e) => setBookingMode(e.target.value as BookingMode)}
                    className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden cursor-pointer"
                  >
                    <option value="one-on-one">One-on-One</option>
                    <option value="group">Group Session</option>
                    <option value="collective">Collective</option>
                    <option value="round-robin">Round Robin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Meeting Location</label>
                <select
                  value={locationType}
                  onChange={(e) => setLocationType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden cursor-pointer"
                >
                  <option value="stealth-meet">Stealth Meet (E2EE Video Call)</option>
                  <option value="in-person">In-Person Consultation</option>
                  <option value="phone">Encrypted Phone Call</option>
                </select>
              </div>

              {/* Assigned Availability Schedule */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Assigned Availability Schedule
                </label>
                <select
                  value={scheduleId}
                  onChange={(e) => setScheduleId(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden cursor-pointer"
                >
                  {schedules.length === 0 ? (
                    <option value="sched-1">General Business Hours (Default)</option>
                  ) : (
                    schedules.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.isDefault ? '(Default Hours)' : '(Custom Schedule)'} • {s.timeZone}
                      </option>
                    ))
                  )}
                </select>
                <p className="text-[10px] text-neutral-500 mt-1">
                  Each event type can be assigned its own unique availability hours, timezone, and date overrides.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-neutral-700 font-semibold">Page Description (max 200 chars)</label>
                  <span className="text-[10px] font-mono text-neutral-400">{description.length}/200</span>
                </div>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value.slice(0, 200))}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden resize-none"
                />
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Custom Booking Link Slug</label>
                <div className="flex items-center bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2">
                  <span className="text-[11px] text-neutral-400 font-mono mr-1">/book/</span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                    className="w-full bg-transparent text-xs font-mono text-neutral-900 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Smooth Accent / Border Colors */}
              <div>
                <label className="block text-neutral-700 font-semibold mb-1.5">Smooth Border &amp; Accent Color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {['#111111', '#2563EB', '#059669', '#7C3AED', '#D97706', '#E11D48'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAccentColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                        accentColor === hex ? 'border-black scale-110 ring-2 ring-offset-1 ring-neutral-300' : 'border-white shadow-xs'
                      }`}
                      title={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-7 h-7 rounded-lg border border-neutral-200 cursor-pointer p-0.5"
                  />
                </div>
              </div>

              {/* Brand Assets Upload (Profile Picture, Company Logo, Favicon) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-neutral-50 border border-neutral-200 rounded-xl">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">Profile Picture</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, setProfileImageUrl)}
                    className="w-full text-[10px] text-neutral-600 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-neutral-900 file:text-white file:text-[10px] file:font-semibold cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">Company Logo</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, setCompanyLogoUrl)}
                    className="w-full text-[10px] text-neutral-600 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-neutral-900 file:text-white file:text-[10px] file:font-semibold cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">Favicon</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, setFaviconUrl)}
                    className="w-full text-[10px] text-neutral-600 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-neutral-900 file:text-white file:text-[10px] file:font-semibold cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between p-3 bg-neutral-50 border border-neutral-200 rounded-xl cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-neutral-900 block">Remove StealthRelay Branding (Pro)</span>
                  <span className="text-[10px] text-neutral-500">Hide Powered by StealthRelay footer on public booking page</span>
                </div>
                <input
                  type="checkbox"
                  checked={hideBranding}
                  onChange={(e) => setHideBranding(e.target.checked)}
                  className="rounded border-neutral-300 text-black focus:ring-black"
                />
              </label>

              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Redirection URL After Booking</label>
                <input
                  type="url"
                  placeholder="https://yourdomain.com/thank-you"
                  value={redirectUrl}
                  onChange={(e) => setRedirectUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Page Background Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={pageColor}
                      onChange={(e) => setPageColor(e.target.value)}
                      className="w-8 h-8 rounded-lg border border-neutral-200 cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={pageColor}
                      onChange={(e) => setPageColor(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Favicon URL</label>
                  <input
                    type="url"
                    placeholder="https://domain.com/favicon.ico"
                    value={faviconUrl.startsWith('data:') ? '' : faviconUrl}
                    onChange={(e) => setFaviconUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Background Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={backgroundImageUrl}
                  onChange={(e) => setBackgroundImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Custom Header Text</label>
                <input
                  type="text"
                  placeholder="e.g. StealthRelay • Confidential Consultation"
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-semibold mb-1">Custom Footer Text</label>
                <input
                  type="text"
                  placeholder="e.g. Powered by StealthRelay • All Rights Reserved"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 border-t border-neutral-100">
                <span className="font-bold text-neutral-800 uppercase tracking-wider text-[10px] block mb-2">
                  SEO & Social Sharing Preview
                </span>
                <div className="space-y-2">
                  <div>
                    <label className="block text-neutral-600 text-[11px] mb-1">Meta SEO Title</label>
                    <input
                      type="text"
                      placeholder="Title shown on Google & social embeds"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-600 text-[11px] mb-1">Meta Description</label>
                    <textarea
                      rows={2}
                      placeholder="Brief summary shown on search results..."
                      value={seoDescription}
                      onChange={(e) => setSeoDescription(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden resize-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-neutral-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#111111] hover:bg-black text-white rounded-xl font-bold cursor-pointer transition shadow-xs"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
