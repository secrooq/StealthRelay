'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  Video,
  Link2,
  Bell,
  HelpCircle,
  Plus,
  Trash2,
  Check,
} from 'lucide-react';
import type {
  BookingEventTypePayload,
  BookingSchedulePayload,
} from '@/lib/bookingsCrypto';
import { formatTimeZoneWithOffset } from '@/lib/timezoneUtils';

export interface CreateMeetingTypeInput {
  title: string;
  companyName: string;
  slug: string;
  description: string;
  duration: number;
  locationType: 'stealth-meet' | 'custom' | 'in-person' | 'phone';
  locationAddress: string;
  showOnBookingPage: boolean;
  designId?: string;
  useDefaultAvailability: boolean;
  scheduleId: string;
  dateRangeId?: string;
  applyDateOverrides?: boolean;
  slotIncrement: number;
  bufferAfter: number;
  reminderValue: number;
  reminderUnit: 'minutes' | 'hours' | 'days';
  redirectUrl: string;
  customQuestions: Array<{
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'select';
    required?: boolean;
  }>;
}

interface NewAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  schedules: BookingSchedulePayload[];
  editingEventType?: BookingEventTypePayload | null;
  onCreateMeetingType: (input: CreateMeetingTypeInput) => Promise<void>;
  onUpdateMeetingType?: (id: string, input: CreateMeetingTypeInput) => Promise<void>;
}

type WizardTab = 'details' | 'availability' | 'slots_links' | 'questions';

const DURATION_PRESETS = [
  { label: '30 mins', value: 30 },
  { label: '45 mins', value: 45 },
  { label: '1 hr', value: 60 },
  { label: '1.5 hrs', value: 90 },
  { label: '2 hrs', value: 120 },
];

const DAY_LABELS: Array<{ key: keyof BookingSchedulePayload['workingDays']; label: string }> = [
  { key: 'mo', label: 'Monday' },
  { key: 'tu', label: 'Tuesday' },
  { key: 'we', label: 'Wednesday' },
  { key: 'th', label: 'Thursday' },
  { key: 'fr', label: 'Friday' },
  { key: 'sa', label: 'Saturday' },
  { key: 'su', label: 'Sunday' },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export default function NewAppointmentModal({
  isOpen,
  onClose,
  schedules,
  editingEventType = null,
  onCreateMeetingType,
  onUpdateMeetingType,
}: NewAppointmentModalProps) {
  const [activeTab, setActiveTab] = useState<WizardTab>('details');
  const [isSaving, setIsSaving] = useState(false);

  // Tab 1: Meeting Details
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [designId, setDesignId] = useState('design-default');
  const [designOptions, setDesignOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [locationType, setLocationType] = useState<'stealth-meet' | 'custom' | 'in-person' | 'phone'>('stealth-meet');
  const [externalToolUrl, setExternalToolUrl] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState<number>(30);
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [showOnBookingPage, setShowOnBookingPage] = useState(true);

  // Tab 2: Availability
  const [useDefaultAvailability, setUseDefaultAvailability] = useState(true);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [dateRangeId, setDateRangeId] = useState('range-default');
  const [dateRangeOptions, setDateRangeOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [applyDateOverrides, setApplyDateOverrides] = useState(true);

  // Tab 3: Slots, Reminders & Links
  const [slotIncrement, setSlotIncrement] = useState<number>(30);
  const [bufferAfter, setBufferAfter] = useState<number>(0);
  const [reminderValue, setReminderValue] = useState<number>(24);
  const [reminderUnit, setReminderUnit] = useState<'minutes' | 'hours' | 'days'>('hours');
  const [customSlug, setCustomSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState('');

  // Tab 4: Questions
  const [customQuestions, setCustomQuestions] = useState<
    Array<{ id: string; label: string; type: 'text' | 'textarea' | 'select'; required: boolean }>
  >([]);
  const [newQuestionLabel, setNewQuestionLabel] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stealthrelay.com';

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined') {
      try {
        const rawDesigns = JSON.parse(localStorage.getItem('stealth_booking_designs_v1') || '[]');
        if (Array.isArray(rawDesigns) && rawDesigns.length > 0) {
          setDesignOptions(rawDesigns);
          if (!editingEventType) setDesignId(rawDesigns[0].id);
        }
        const rawRanges = JSON.parse(localStorage.getItem('stealth_booking_date_range_presets_v1') || '[]');
        if (Array.isArray(rawRanges) && rawRanges.length > 0) {
          setDateRangeOptions(rawRanges);
          if (!editingEventType) setDateRangeId(rawRanges[0].id);
        }
      } catch {}
    }

    if (editingEventType) {
      setActiveTab('details');
      setTitle(editingEventType.title || '');
      setCompanyName(editingEventType.headerText || '');
      setDesignId((editingEventType as any).designId || 'design-default');
      setDateRangeId((editingEventType as any).dateRangeId || 'range-default');
      setApplyDateOverrides((editingEventType as any).applyDateOverrides !== false);
      setLocationType(editingEventType.locationType || 'stealth-meet');
      setExternalToolUrl(editingEventType.locationAddress || '');
      setDescription(editingEventType.description || '');
      const dur = editingEventType.duration || 30;
      setDuration(dur);
      setIsCustomDuration(!DURATION_PRESETS.some((p) => p.value === dur));
      setShowOnBookingPage(editingEventType.showOnBookingPage !== false);
      setUseDefaultAvailability(!editingEventType.scheduleId);
      if (editingEventType.scheduleId) setSelectedScheduleId(editingEventType.scheduleId);
      setBufferAfter(editingEventType.bufferAfter || 0);
      setReminderValue(editingEventType.reminderValue || 24);
      setReminderUnit(editingEventType.reminderUnit || 'hours');
      setCustomSlug(editingEventType.slug || '');
      setSlugTouched(true);
      setRedirectUrl(editingEventType.redirectUrl || '');
      setCustomQuestions(
        (editingEventType.customQuestions || []).map((q) => ({
          id: q.id,
          label: q.label,
          type: q.type || 'text',
          required: Boolean(q.required),
        }))
      );
      return;
    }

    const defaultSched = schedules.find((s) => s.isDefault) || schedules[0];
    if (defaultSched && !selectedScheduleId) {
      setSelectedScheduleId(defaultSched.id);
    }
  }, [isOpen, editingEventType, schedules, selectedScheduleId]);

  useEffect(() => {
    if (!slugTouched) {
      setCustomSlug(slugify(title));
    }
  }, [title, slugTouched]);

  if (!isOpen) return null;

  const activeSchedule =
    schedules.find((s) => s.id === (selectedScheduleId || schedules.find((x) => x.isDefault)?.id || schedules[0]?.id)) ||
    schedules[0];

  const handleAddQuestion = () => {
    const trimmed = newQuestionLabel.trim();
    if (!trimmed) return;
    setCustomQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: trimmed,
        type: 'text',
        required: false,
      },
    ]);
    setNewQuestionLabel('');
  };

  const handleSaveMeetingType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setActiveTab('details');
      alert('Please enter a meeting type name.');
      return;
    }
    setIsSaving(true);
    try {
      const payload: CreateMeetingTypeInput = {
        title: title.trim(),
        companyName: companyName.trim(),
        slug: slugify(customSlug || title) || `meeting-${Date.now().toString(36)}`,
        description: description.trim(),
        duration: Math.max(5, Number(duration) || 30),
        locationType,
        locationAddress: locationType === 'custom' ? externalToolUrl.trim() : '',
        showOnBookingPage,
        designId,
        useDefaultAvailability,
        scheduleId: selectedScheduleId || activeSchedule?.id || '',
        dateRangeId,
        applyDateOverrides,
        slotIncrement,
        bufferAfter,
        reminderValue,
        reminderUnit,
        redirectUrl: redirectUrl.trim(),
        customQuestions,
      };
      if (editingEventType && onUpdateMeetingType) {
        await onUpdateMeetingType(editingEventType.id, payload);
      } else {
        await onCreateMeetingType(payload);
      }
      setTitle('');
      setCompanyName('');
      setDescription('');
      setCustomSlug('');
      setSlugTouched(false);
      setExternalToolUrl('');
      setRedirectUrl('');
      setCustomQuestions([]);
      setActiveTab('details');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-neutral-200 max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3 bg-neutral-50/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#111111] text-white flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 text-sm">
                {editingEventType
                  ? `Edit Meeting Type — ${editingEventType.title}`
                  : 'New Appointment / Meeting Type'}
              </h3>
              <p className="text-[11px] text-neutral-500">
                Configure meeting details, availability, reminders, links &amp; questions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-200/70 text-neutral-500 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveMeetingType} className="flex-1 flex flex-col overflow-hidden">
          {/* Left-Side Vertical Tabs + Right-Side Content */}
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Left Tabs Rail */}
            <aside className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 bg-neutral-50/50 p-3 flex md:flex-col gap-1 overflow-x-auto">
              {[
                { id: 'details' as WizardTab, label: '1. Meeting Details', icon: Video },
                { id: 'availability' as WizardTab, label: '2. Availability', icon: Clock },
                { id: 'slots_links' as WizardTab, label: '3. Slots, Reminders & Links', icon: Link2 },
                { id: 'questions' as WizardTab, label: '4. Questions', icon: HelpCircle },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-left whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white shadow-xs'
                        : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </aside>

            {/* Right Content Area */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {activeTab === 'details' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-700 block mb-1">
                      Meeting type name *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. 30-Min Discovery Call"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700 block mb-1">
                      Company name (shown top-left with logo)
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Acme Corp"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Communication tool / location
                      </label>
                      <select
                        value={locationType}
                        onChange={(e) => setLocationType(e.target.value as typeof locationType)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm bg-white focus:outline-none focus:border-neutral-900"
                      >
                        <option value="stealth-meet">Stealth Video Call</option>
                        <option value="custom">External (Zoom / Google Meet / Zoho)</option>
                        <option value="phone">Phone Call</option>
                        <option value="in-person">In-Person Meeting</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Duration
                      </label>
                      <select
                        value={isCustomDuration ? 'custom' : String(duration)}
                        onChange={(e) => {
                          if (e.target.value === 'custom') {
                            setIsCustomDuration(true);
                          } else {
                            setIsCustomDuration(false);
                            setDuration(Number(e.target.value));
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm bg-white focus:outline-none focus:border-neutral-900"
                      >
                        {DURATION_PRESETS.map((preset) => (
                          <option key={preset.value} value={String(preset.value)}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                  </div>

                  {locationType === 'custom' && (
                    <input
                      type="url"
                      value={externalToolUrl}
                      onChange={(e) => setExternalToolUrl(e.target.value)}
                      placeholder="Paste Zoom, Google Meet, or Zoho Meeting link..."
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-neutral-900"
                    />
                  )}

                  {isCustomDuration && (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={480}
                        value={duration}
                        onChange={(e) => setDuration(Number(e.target.value) || 30)}
                        className="w-28 px-3 py-1.5 rounded-xl border border-neutral-200 text-sm"
                      />
                      <span className="text-xs text-neutral-500">minutes</span>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-neutral-700">Description</label>
                      <span className="text-[11px] text-neutral-400">{description.length}/500</span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief agenda or notes shown to invitees..."
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-neutral-900 resize-none"
                    />
                  </div>

                  {designOptions.length > 0 && (
                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Booking Page Design
                      </label>
                      <select
                        value={designId}
                        onChange={(e) => setDesignId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm bg-white focus:outline-none focus:border-neutral-900"
                      >
                        {designOptions.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 bg-neutral-50 cursor-pointer">
                    <div>
                      <span className="text-xs font-bold text-neutral-800 block">
                        Show on the main booking page
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Visitors on your public booking page can select this meeting type.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={showOnBookingPage}
                      onChange={(e) => setShowOnBookingPage(e.target.checked)}
                      className="w-4 h-4 accent-[#111111] rounded"
                    />
                  </label>
                </div>
              )}

              {activeTab === 'availability' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-neutral-700 block mb-1">
                      Custom Hours Schedule
                    </label>
                    <select
                      value={selectedScheduleId || activeSchedule?.id || ''}
                      onChange={(e) => {
                        setSelectedScheduleId(e.target.value);
                        setUseDefaultAvailability(false);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm bg-white focus:outline-none focus:border-neutral-900"
                    >
                      {schedules.map((sched) => (
                        <option key={sched.id} value={sched.id}>
                          {sched.name} ({formatTimeZoneWithOffset(sched.timeZone)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {dateRangeOptions.length > 0 && (
                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Date Range Preset
                      </label>
                      <select
                        value={dateRangeId}
                        onChange={(e) => setDateRangeId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm bg-white focus:outline-none focus:border-neutral-900"
                      >
                        {dateRangeOptions.map((dr) => (
                          <option key={dr.id} value={dr.id}>
                            {dr.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 cursor-pointer">
                    <div>
                      <span className="text-xs font-bold text-neutral-900 block">
                        Apply Date Overrides
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Enforce holidays &amp; custom date overrides from Availability ({(activeSchedule?.dateOverrides || []).length} configured).
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={applyDateOverrides}
                      onChange={(e) => setApplyDateOverrides(e.target.checked)}
                      className="w-4 h-4 accent-[#111111] rounded"
                    />
                  </label>

                  {activeSchedule && (
                    <div className="rounded-2xl border border-neutral-200 p-4 space-y-2 bg-white">
                      <div className="flex items-center justify-between text-xs font-bold text-neutral-800 mb-2">
                        <span>{activeSchedule.name}</span>
                        <span className="text-[11px] font-medium text-neutral-500">
                          {formatTimeZoneWithOffset(activeSchedule.timeZone)}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {DAY_LABELS.map((d) => {
                          const daySched = activeSchedule.workingDays?.[d.key];
                          const ranges = daySched?.enabled ? daySched.ranges : [];
                          return (
                            <div
                              key={d.key}
                              className="flex items-center justify-between text-xs py-1 border-b border-neutral-100 last:border-b-0"
                            >
                              <span className="font-medium text-neutral-700 w-28">{d.label}</span>
                              {ranges.length > 0 ? (
                                <span className="text-neutral-900 font-semibold">
                                  {ranges.map((r) => `${r.start} – ${r.end}`).join(', ')}
                                </span>
                              ) : (
                                <span className="text-neutral-400">Unavailable</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'slots_links' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Start time increment
                      </label>
                      <select
                        value={slotIncrement}
                        onChange={(e) => setSlotIncrement(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-sm bg-white"
                      >
                        <option value={15}>Every 15 minutes</option>
                        <option value={30}>Every 30 minutes</option>
                        <option value={60}>Every 60 minutes</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-700 block mb-1">
                        Break between meetings
                      </label>
                      <select
                        value={bufferAfter}
                        onChange={(e) => setBufferAfter(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-sm bg-white"
                      >
                        <option value={0}>No break</option>
                        <option value={10}>10 minutes</option>
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-neutral-200 bg-neutral-50/70 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800">
                      <Bell className="w-3.5 h-3.5" />
                      Email reminder before meeting
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={reminderValue}
                        onChange={(e) => setReminderValue(Math.max(1, Number(e.target.value) || 1))}
                        className="w-24 px-3 py-2 rounded-xl border border-neutral-200 text-sm bg-white"
                      />
                      <select
                        value={reminderUnit}
                        onChange={(e) => setReminderUnit(e.target.value as 'minutes' | 'hours' | 'days')}
                        className="px-3 py-2 rounded-xl border border-neutral-200 text-sm bg-white"
                      >
                        <option value="minutes">Minutes before</option>
                        <option value="hours">Hours before</option>
                        <option value="days">Days before</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700 block mb-1">
                      Custom meeting link
                    </label>
                    <div className="flex items-center rounded-xl border border-neutral-200 overflow-hidden bg-neutral-50">
                      <span className="px-3 py-2 text-xs text-neutral-500 border-r border-neutral-200 truncate max-w-[210px]">
                        {origin}/book/
                      </span>
                      <input
                        type="text"
                        value={customSlug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setCustomSlug(slugify(e.target.value));
                        }}
                        placeholder="discovery-call"
                        className="flex-1 px-3 py-2 text-sm bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-700 block mb-1">
                      Redirection link after booking (optional)
                    </label>
                    <input
                      type="url"
                      value={redirectUrl}
                      onChange={(e) => setRedirectUrl(e.target.value)}
                      placeholder="https://yourdomain.com/thank-you"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-neutral-900"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'questions' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-600">
                    <span className="font-bold text-neutral-900 block mb-0.5">
                      Ask questions to participants
                    </span>
                    Name and email are collected automatically and saved to Stealth Contacts. Add custom questions below.
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newQuestionLabel}
                      onChange={(e) => setNewQuestionLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddQuestion();
                        }
                      }}
                      placeholder="e.g. What topic would you like to focus on?"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add question
                    </button>
                  </div>

                  {customQuestions.length === 0 ? (
                    <p className="text-xs text-neutral-400 text-center py-6 border border-dashed border-neutral-200 rounded-2xl">
                      No custom questions added yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {customQuestions.map((q, idx) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200 bg-white"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-neutral-900 block truncate">
                              {idx + 1}. {q.label}
                            </span>
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500 mt-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={q.required}
                                onChange={(e) =>
                                  setCustomQuestions((prev) =>
                                    prev.map((item) =>
                                      item.id === q.id ? { ...item, required: e.target.checked } : item
                                    )
                                  )
                                }
                                className="accent-[#111111]"
                              />
                              Required answer
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCustomQuestions((prev) => prev.filter((item) => item.id !== q.id))
                            }
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-neutral-200 flex items-center justify-between gap-3 bg-neutral-50/70 shrink-0">
            <div className="text-[11px] text-neutral-500">
              Switch tabs on the left before saving.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {isSaving ? 'Saving...' : editingEventType ? 'Save Changes' : 'Save Meeting Type'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
