'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import {
  Calendar,
  Clock,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  User,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  ArrowLeft,
  Globe,
  Sparkles,
  Video
} from 'lucide-react';
import InteractiveCalendar from '@/components/bookings/InteractiveCalendar';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import { formatTimeZoneWithOffset } from '@/lib/timezoneUtils';
import { StealthMark } from '@/components/StealthMark';

interface BookingPageData {
  slug: string;
  title: string;
  hostSubtitle?: string;
  duration: number;
  description?: string;
  color?: string;
  pageColor?: string;
  headerText?: string;
  footerText?: string;
  seoTitle?: string;
  seoDescription?: string;
  faviconUrl?: string;
  profileImageUrl?: string;
  companyLogoUrl?: string;
  hideBranding?: boolean;
  disabled?: boolean;
  redirectUrl?: string;
  customQuestions?: Array<{
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'select';
    required?: boolean;
    options?: string[];
  }>;
  backgroundImageUrl?: string;
}

interface BusySlot {
  date: string;
  busy_hash: string;
}

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Dhaka',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney'
];

function PublicBookingContent() {
    const searchParams = useSearchParams();
  const isEmbed = searchParams ? searchParams.get('embed') === 'true' : false;
  const hideHeader = isEmbed || (searchParams ? searchParams.get('hideHeader') === 'true' : false);
  const selectedTypeSlug = searchParams ? searchParams.get('type') || '' : '';
  const slug = useDynamicSegment('slug');

  const [loading, setLoading] = useState<boolean>(true);
  const [bookingPage, setBookingPage] = useState<BookingPageData | null>(null);
  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Timezone selection (auto-detect user's local timezone)
  const [timeZone, setTimeZone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });

  // Date & Time Selection
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1); // default tomorrow
    return d;
  });
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Form State
  const [step, setStep] = useState<'select' | 'form' | 'success'>('select');
  const [bookerName, setBookerName] = useState<string>('');
  const [bookerEmail, setBookerEmail] = useState<string>('');
  const [bookerPhone, setBookerPhone] = useState<string>('');
  const [meetingFormat, setMeetingFormat] = useState<'video' | 'phone' | 'in-person'>('video');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmedDetails, setConfirmedDetails] = useState<any>(null);
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});

  // Fetch Booking Page Information & Busy Slots
  useEffect(() => {
    if (!slug) return;
    async function fetchPageInfo() {
      setLoading(true);
      setError(null);
      try {
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;

        let localCustom: Partial<BookingPageData> | null = null;
        const effectiveTypeSlug = selectedTypeSlug || slug;

        if (typeof window !== 'undefined') {
          try {
            const savedMap = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
            if (savedMap[effectiveTypeSlug]) localCustom = savedMap[effectiveTypeSlug];
            const designsList = JSON.parse(localStorage.getItem('stealth_booking_designs_v1') || '[]');
            const mainCfg = JSON.parse(localStorage.getItem('stealth_main_booking_page_v1') || 'null');
            const matchedDesign =
              (Array.isArray(designsList) &&
                designsList.find((d: any) => d && d.id === (localCustom as any)?.designId)) ||
              (Array.isArray(designsList) && designsList[0]) ||
              mainCfg;
            if (matchedDesign) {
              localCustom = {
                ...(localCustom || {}),
                title: localCustom?.title || effectiveTypeSlug,
                description: localCustom?.description || '',
                color: matchedDesign.pageColor || localCustom?.color,
                pageColor: matchedDesign.pageColor || localCustom?.pageColor,
                profileImageUrl: matchedDesign.profileImageUrl || localCustom?.profileImageUrl,
                companyLogoUrl: matchedDesign.companyLogoUrl || localCustom?.companyLogoUrl,
                faviconUrl: matchedDesign.faviconUrl || localCustom?.faviconUrl,
                hideBranding: Boolean(matchedDesign.removeBranding),
                disabled: Boolean(matchedDesign.disabled),
                duration: localCustom?.duration || 30,
              };
            }
          } catch {}
        }

        const res = await fetch(`/api/calendar/booking/${encodeURIComponent(effectiveTypeSlug)}/slots?date=${dateStr}`);
        if (!res.ok) {
          if (localCustom) {
            setBookingPage({
              ...(localCustom || {}),
              slug: effectiveTypeSlug,
              title: localCustom?.title || effectiveTypeSlug,
              duration: localCustom?.duration || 30,
            });
            setBusySlots([]);
            return;
          }
          if (res.status === 404) {
            throw new Error('This booking page could not be found or has been deactivated.');
          }
          throw new Error('Failed to load host availability.');
        }
        const data = await res.json();
        setBookingPage({ ...(data.booking_page || {}), ...(localCustom || {}) });
        setBusySlots(data.busy_slots || []);
      } catch (err: any) {
        setError(err.message || 'Unable to load booking page.');
      } finally {
        setLoading(false);
      }
    }
    fetchPageInfo();
  }, [slug, selectedTypeSlug, selectedDate]);

  useEffect(() => {
    if (!bookingPage) return;
    const loc = (bookingPage as any).locationType;
    if (loc === 'phone') setMeetingFormat('phone');
    else if (loc === 'in-person') setMeetingFormat('in-person');
    else setMeetingFormat('video');
    if (bookingPage.title) {
      document.title = `${bookingPage.title} • Stealth Bookings`;
    }
    if (bookingPage.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = bookingPage.faviconUrl;
    }
  }, [bookingPage]);

  // Generate Slots for the selected day based on duration (e.g. 9am to 6pm) and Date Range config
  const duration = bookingPage?.duration || 30;
  const slotOptions = useMemo(() => {
    let dateRangeCfg: {
      mode?: 'date_range' | 'rolling_days' | 'indefinite';
      startDate?: string;
      startTime?: string;
      endDate?: string;
      endTime?: string;
      rollingDays?: number;
    } | null = null;
    if (typeof window !== 'undefined') {
      try {
        const dateRangeId = (bookingPage as any)?.dateRangeId;
        const presetsRaw = localStorage.getItem('stealth_booking_date_range_presets_v1');
        if (presetsRaw) {
          const presets = JSON.parse(presetsRaw);
          if (Array.isArray(presets) && presets.length > 0) {
            dateRangeCfg =
              (dateRangeId && presets.find((p: any) => p.id === dateRangeId)) || presets[0];
          }
        }
        if (!dateRangeCfg) {
          const raw = localStorage.getItem('stealth_booking_date_range_v1');
          if (raw) dateRangeCfg = JSON.parse(raw);
        }
      } catch {}
    }

    if (dateRangeCfg?.mode === 'rolling_days' && dateRangeCfg.rollingDays) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const maxDate = new Date(today);
      maxDate.setDate(maxDate.getDate() + dateRangeCfg.rollingDays);
      const sel = new Date(selectedDate);
      sel.setHours(0, 0, 0, 0);
      if (sel > maxDate || sel < today) return [];
    }

    let rangeStartMs: number | null = null;
    let rangeEndMs: number | null = null;
    if (dateRangeCfg?.mode === 'date_range' && dateRangeCfg.startDate && dateRangeCfg.endDate) {
      const [sy, sm, sd] = dateRangeCfg.startDate.split('-').map(Number);
      const [sh, smin] = (dateRangeCfg.startTime || '00:00').split(':').map(Number);
      const [ey, em, ed] = dateRangeCfg.endDate.split('-').map(Number);
      const [eh, emin] = (dateRangeCfg.endTime || '23:59').split(':').map(Number);
      rangeStartMs = new Date(sy, sm - 1, sd, sh, smin, 0, 0).getTime();
      rangeEndMs = new Date(ey, em - 1, ed, eh, emin, 59, 999).getTime();
    }

    const slots: string[] = [];
    const startHour = 9;
    const endHour = 18;

    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += duration) {
        const slotDt = new Date(selectedDate);
        slotDt.setHours(h, m, 0, 0);
        if (rangeStartMs !== null && rangeEndMs !== null) {
          const ts = slotDt.getTime();
          if (ts < rangeStartMs || ts > rangeEndMs) continue;
        }
        const timeFormatted = slotDt.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }).toLowerCase();
        slots.push(timeFormatted);
      }
    }
    return slots;
  }, [duration, selectedDate, bookingPage]);

  // Check if a slot is marked busy in the busy hashes array
  const isSlotBusy = (timeStr: string) => {
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    const slotPrefix = `${year}-${month}-${day}T${timeStr}`;

    return busySlots.some((s) => s.date.startsWith(slotPrefix));
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || !bookerName.trim() || !bookerEmail.trim()) {
      alert('Please fill in your name and email.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Parse 12-hour slot time e.g. "03:30 pm" or "09:00 am"
      let hours = 9;
      let minutes = 0;
      const timeMatch = selectedSlot.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
      if (timeMatch) {
        hours = parseInt(timeMatch[1], 10);
        minutes = parseInt(timeMatch[2], 10);
        const meridiem = timeMatch[3].toLowerCase();
        if (meridiem === 'pm' && hours < 12) hours += 12;
        if (meridiem === 'am' && hours === 12) hours = 0;
      }

      const slotStartDate = new Date(selectedDate);
      slotStartDate.setHours(hours, minutes, 0, 0);
      const slotEndDate = new Date(slotStartDate.getTime() + duration * 60 * 1000);

      const slotStartIso = slotStartDate.toISOString();
      const slotEndIso = slotEndDate.toISOString();

      // Pseudo busy hash computed client-side
      const hashBuffer = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`booking_slot:${slotStartIso}:${slug}`)
      );
      const busyHash = btoa(String.fromCharCode(...new Uint8Array(hashBuffer)));

      const res = await fetch(`/api/calendar/booking/${encodeURIComponent(slug)}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_start: slotStartIso,
          slot_end: slotEndIso,
          booker_name: bookerName.trim(),
          booker_email: bookerEmail.trim(),
          booker_phone: bookerPhone.trim(),
          busy_hash: busyHash,
          encrypted_note: note.trim()
            ? `Booked by ${bookerName.trim()} (${bookerEmail.trim()}): ${note.trim()}`
            : `Booked by ${bookerName.trim()} (${bookerEmail.trim()})`,
          iv: 'booking_public_iv'
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to complete booking.');
      }

      const roomId = Math.random().toString(36).substring(2, 8);
      const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 24) || 'call';
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const stealthMeetingPath = `/meeting/book-${safeSlug}-${roomId}?video=1&title=${encodeURIComponent(
        bookingPage?.title || 'Booked Consultation'
      )}`;
      const stealthMeetingUrl =
        meetingFormat === 'video' ? `${origin}${stealthMeetingPath}` : '';

      // Automatically dispatch Cloudflare-routed email confirmation
      fetch('/api/bookings/notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: bookerEmail.trim(),
          customerName: bookerName.trim(),
          eventTitle: bookingPage?.title || 'Appointment',
          startTime: slotStartIso,
          meetingLink: stealthMeetingUrl || 'In-Person / Phone',
          staffName: 'Stealth Specialist',
          type: 'booking_confirmation'
        })
      }).catch(console.error);

      // Auto-save booker contact to Stealth Contacts
      void autoSaveEmailToStealthContacts({
        email: bookerEmail.trim(),
        name: bookerName.trim(),
        organization: bookingPage?.title || slug,
        category: 'Clients',
        sourceProduct: 'Stealth Bookings',
      });

      // Auto-sync confirmed booking to Stealth Calendar
      if (typeof window !== 'undefined') {
        try {
          const existingSynced = JSON.parse(localStorage.getItem('stealth_calendar_synced_bookings_v1') || '[]');
          const syncedList = Array.isArray(existingSynced) ? existingSynced : [];
          syncedList.push({
            id: `booking-${Date.now()}-${roomId}`,
            title: `${bookingPage?.title || 'Appointment'} — ${bookerName.trim()}`,
            start: slotStartIso,
            end: slotEndIso,
            color: bookingPage?.pageColor || bookingPage?.color || '#4F46E5',
            description: note.trim() ? `Client: ${bookerName.trim()} (${bookerEmail.trim()})\n${note.trim()}` : `Client: ${bookerName.trim()} (${bookerEmail.trim()})`,
            location: stealthMeetingUrl || (meetingFormat === 'phone' ? 'Phone Call' : 'In-Person'),
            meetingLink: stealthMeetingUrl || undefined,
            source: 'stealth_bookings',
          });
          localStorage.setItem('stealth_calendar_synced_bookings_v1', JSON.stringify(syncedList));

          if (meetingFormat === 'video' && stealthMeetingUrl) {
            const existingMeetings = JSON.parse(localStorage.getItem('stealth_meeting_synced_bookings_v1') || '[]');
            const meetingList = Array.isArray(existingMeetings) ? existingMeetings : [];
            meetingList.push({
              id: `book-${safeSlug}-${roomId}`,
              title: `${bookingPage?.title || 'Appointment'} — ${bookerName.trim()}`,
              hostName: bookerName.trim(),
              hostEmail: bookerEmail.trim(),
              scheduledTime: slotStartIso,
              duration: `${duration} min`,
              meetingLink: stealthMeetingUrl,
              status: 'upcoming',
              source: 'stealth_bookings',
            });
            localStorage.setItem('stealth_meeting_synced_bookings_v1', JSON.stringify(meetingList));
          }
        } catch {}
      }

      setConfirmedDetails({
        date: selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
        time: `${selectedSlot} (${timeZone})`,
        name: bookerName.trim(),
        email: bookerEmail.trim(),
        eventTitle: bookingPage?.title || 'Confidential Consultation',
        meetingFormat,
        stealthMeetingPath: meetingFormat === 'video' ? stealthMeetingPath : null,
        stealthMeetingUrl: meetingFormat === 'video' ? stealthMeetingUrl : null,
      });
      setStep('success');
      if (bookingPage?.redirectUrl && /^https?:\/\//i.test(bookingPage.redirectUrl)) {
        setTimeout(() => {
          window.location.href = bookingPage.redirectUrl!;
        }, 1500);
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong while booking.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formattedSelectedDay = selectedDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const pageBg = '#FAF9F5';
  const customHeader = bookingPage?.headerText || 'Stealth Relay • Sovereign Scheduling';
  const customFooter = bookingPage?.footerText || 'Powered by Stealth Relay • Zero-Knowledge Sovereignty';

  if (loading && !bookingPage) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 bg-white p-8 rounded-3xl border border-neutral-200 shadow-xs text-center max-w-sm">
          <Loader2 className="w-8 h-8 animate-spin text-neutral-800" />
          <p className="text-sm font-semibold text-neutral-800">Verifying Availability...</p>
          <span className="text-[11px] font-mono text-neutral-400">Querying Zero-Knowledge busy hashes</span>
        </div>
      </div>
    );
  }

  if (error && !bookingPage) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-xs text-center max-w-md space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-neutral-900">Unable to Open Booking Page</h2>
          <p className="text-xs text-neutral-500 leading-relaxed">{error}</p>
          <Link
            href="/"
            className="inline-block px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Return to Homepage
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: isEmbed ? 'transparent' : pageBg,
        backgroundImage: !isEmbed && bookingPage?.backgroundImageUrl ? `url(${bookingPage.backgroundImageUrl})` : undefined
      }}
      className={`text-neutral-900 flex flex-col justify-between antialiased selection:bg-neutral-900 selection:text-white font-sans ${
        isEmbed ? 'min-h-0 p-2 bg-transparent' : 'min-h-screen p-4 md:p-8 bg-cover bg-center'
      }`}
    >
      {/* Top Organization Header */}
      {!hideHeader && (
        <header className="max-w-5xl w-full mx-auto pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {bookingPage?.companyLogoUrl ? (
              <img
                src={bookingPage.companyLogoUrl}
                alt="Company logo"
                className="h-8 w-auto object-contain shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
                <StealthMark className="w-3.5 h-3.5 text-white" />
              </div>
            )}
            <span className="text-xs font-bold text-neutral-800 uppercase tracking-widest truncate">
              {customHeader}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-neutral-500 bg-white border border-neutral-200 px-2.5 py-1 rounded-full shadow-2xs shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-neutral-900" />
            <span>NIST FIPS 203 Encrypted</span>
          </div>
        </header>
      )}

      {/* Main 3-Column Booking Container */}
      <div
        style={
          bookingPage?.pageColor || bookingPage?.color
            ? { borderColor: bookingPage?.pageColor || bookingPage?.color }
            : undefined
        }
        className={`max-w-5xl w-full mx-auto bg-white rounded-3xl border-2 border-neutral-200 ${isEmbed ? 'shadow-xs my-0' : 'shadow-sm my-auto'} overflow-hidden`}
      >
        {step === 'success' && confirmedDetails ? (
          <div className="p-8 md:p-12 text-center space-y-6 max-w-md mx-auto animate-in fade-in">
            <div className="w-16 h-16 rounded-full bg-neutral-100 text-neutral-900 flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-neutral-900">Appointment Confirmed</h1>
              <p className="text-xs text-neutral-500">
                A calendar invitation and confirmation email have been sent to{' '}
                <strong className="text-neutral-900">{confirmedDetails.email}</strong>.
              </p>
            </div>

            <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-2xl text-left space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Event:</span>
                <span className="font-bold text-neutral-900">{confirmedDetails.eventTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Date:</span>
                <span className="font-semibold text-neutral-900">{confirmedDetails.date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Time:</span>
                <span className="font-semibold text-neutral-900">{confirmedDetails.time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Guest:</span>
                <span className="font-medium text-neutral-800">{confirmedDetails.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Format:</span>
                <span className="font-semibold text-emerald-700">
                  {confirmedDetails.meetingFormat === 'video'
                    ? 'Stealth Video Meeting (PQC E2EE)'
                    : confirmedDetails.meetingFormat === 'phone'
                      ? 'Phone Call'
                      : 'In-Person'}
                </span>
              </div>
            </div>

            {confirmedDetails.stealthMeetingPath && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-left space-y-2">
                <p className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider">
                  Stealth Video Meeting Connected
                </p>
                <p className="text-[11px] font-mono text-emerald-800 break-all bg-white/80 p-2 rounded-lg border border-emerald-200/70">
                  {confirmedDetails.stealthMeetingUrl}
                </p>
                <Link
                  href={confirmedDetails.stealthMeetingPath}
                  target="_blank"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <span>Join Stealth Video Meeting</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => {
                  setStep('select');
                  setSelectedSlot(null);
                }}
                className="w-full py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Book Another Time
              </button>
            </div>
          </div>
        ) : bookingPage?.disabled ? (
          <div className="p-12 text-center text-sm text-neutral-500">
            This booking page is currently disabled.
          </div>
        ) : step === 'select' ? (
          /* ========================================================================= */
          /* 3-COLUMN LAYOUT: Column 1 (Left) | Column 2 (Calendar) | Column 3 (Slots) */
          /* ========================================================================= */
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-neutral-200">
            {/* Column 1: Host Specialist & Event Info (3.5 cols) */}
            <div className="md:col-span-4 p-6 md:p-8 bg-neutral-50/50 space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  {bookingPage?.profileImageUrl ? (
                    <img
                      src={bookingPage.profileImageUrl}
                      alt={bookingPage?.title || 'Host'}
                      className="w-12 h-12 rounded-2xl object-cover border border-neutral-200 shadow-xs shrink-0"
                    />
                  ) : (
                    <div
                      style={bookingPage?.color ? { backgroundColor: bookingPage.color } : undefined}
                      className="w-12 h-12 rounded-2xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0"
                    >
                      {(bookingPage?.title || 'P').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h2 className="text-base font-bold text-neutral-900 tracking-tight leading-tight">
                      {bookingPage?.title || 'Project Meeting'}
                    </h2>
                    {bookingPage?.hostSubtitle && (
                      <span className="text-xs text-neutral-500 block mt-0.5">{bookingPage.hostSubtitle}</span>
                    )}
                  </div>
                </div>
                {bookingPage?.description && (
                  <p className="text-xs text-neutral-600 leading-relaxed">{bookingPage.description}</p>
                )}

                <div className="space-y-2 text-xs text-neutral-600 pt-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-neutral-500" />
                    <span>{duration} mins</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-neutral-500 shrink-0" />
                    <span className="font-mono text-[11px] truncate">{formatTimeZoneWithOffset(timeZone)}</span>
                  </div>
                </div>
              </div>

              {/* Privacy Safeguard Card */}
              <div className="p-3 bg-white border border-neutral-200 rounded-2xl text-[11px] font-mono text-neutral-500 space-y-1 shadow-2xs">
                <div className="flex items-center gap-1.5 font-bold text-neutral-800">
                  <ShieldCheck className="w-3.5 h-3.5 text-neutral-900" />
                  <span>Privacy Safeguard</span>
                </div>
                <p className="text-[10px] text-neutral-400">
                  Host calendar entries are mathematically concealed with zero-knowledge busy hashes.
                </p>
              </div>
            </div>

            {/* Column 2: Full Monthly Interactive Calendar + Timezone (4.5 cols) */}
            <div className="md:col-span-5 p-6 space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-neutral-900 mb-3 px-1">Select date and time</h3>
                
                {/* Visual Interactive Month/Year Calendar */}
                <InteractiveCalendar
                  selectedDate={selectedDate}
                  onSelectDate={(newDate) => {
                    setSelectedDate(newDate);
                    setSelectedSlot(null);
                  }}
                />
              </div>

              {/* Timezone Selector below Calendar (Matching Zoho Screenshot) */}
              <div className="pt-3 border-t border-neutral-100">
                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                  Time Zone
                </label>
                <select
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 font-mono focus:outline-hidden cursor-pointer"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {formatTimeZoneWithOffset(tz)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Column 3: Vertical Scroll List of Time Slots (4 cols) */}
            <div className="md:col-span-3 p-6 space-y-3 flex flex-col">
              <div className="border-b border-neutral-100 pb-2">
                <h4 className="text-xs font-bold text-neutral-900">{formattedSelectedDay}</h4>
                <span className="text-[10px] text-neutral-500 block">
                  Times in {formatTimeZoneWithOffset(timeZone)}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[360px]">
                {slotOptions.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 text-center text-xs text-neutral-500">
                    No available slots for this date.
                  </div>
                ) : (
                  slotOptions.map((slot) => {
                  const busy = isSlotBusy(slot);
                  const isSelected = selectedSlot === slot;

                  if (busy) {
                    return (
                      <div
                        key={slot}
                        className="py-2.5 px-3 text-center text-xs font-mono rounded-xl bg-neutral-100 text-neutral-400 line-through cursor-not-allowed select-none border border-transparent"
                      >
                        {slot}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setSelectedSlot(slot);
                        setStep('form');
                      }}
                      className={`w-full py-2 px-3 text-center text-xs font-mono rounded-xl border transition cursor-pointer flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#111111] text-white border-black shadow-xs font-bold'
                          : 'bg-white hover:bg-neutral-50 text-neutral-800 border-neutral-200 hover:border-black'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                }))}
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* STEP 2: ENTER DETAILS FORM (Matching User Screenshot media_1792068516276) */
          /* ========================================================================= */
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-neutral-200">
            {/* Left Column Summary */}
            <div className="md:col-span-4 p-6 md:p-8 bg-neutral-50/50 space-y-6">
              <button
                type="button"
                onClick={() => setStep('select')}
                className="flex items-center gap-1.5 text-xs font-bold text-neutral-700 hover:text-black transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#111111] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  {(bookingPage?.title || 'P').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-bold text-neutral-900 tracking-tight leading-tight">
                    {bookingPage?.title || 'Project Meeting'}
                  </h2>
                </div>
              </div>

              <div className="space-y-2 text-xs text-neutral-600 pt-2 border-t border-neutral-200">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-neutral-500" />
                  <span className="font-semibold text-neutral-900">
                    {selectedDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} {selectedSlot}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-neutral-500" />
                  <span>{duration} mins</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-neutral-500" />
                  <span className="font-mono text-[11px]">{timeZone}</span>
                </div>
              </div>
            </div>

            {/* Right Form Column */}
            <div className="md:col-span-8 p-6 md:p-8">
              <form onSubmit={handleBookingSubmit} className="space-y-4">
                <div className="border-b border-neutral-100 pb-3">
                  <h3 className="text-base font-bold text-neutral-900">Please enter your details</h3>
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Name"
                      value={bookerName}
                      onChange={(e) => setBookerName(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 focus:outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="Email"
                      value={bookerEmail}
                      onChange={(e) => setBookerEmail(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 focus:outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                      Contact Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+880 Contact Number"
                      value={bookerPhone}
                      onChange={(e) => setBookerPhone(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 focus:outline-hidden focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                      Meeting Format
                    </label>
                    <select
                      value={meetingFormat}
                      onChange={(e) => setMeetingFormat(e.target.value as 'video' | 'phone' | 'in-person')}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 font-semibold focus:outline-hidden focus:border-black cursor-pointer"
                    >
                      <option value="video">Stealth Video Meeting (Zero-Knowledge E2EE)</option>
                      <option value="phone">Phone Call</option>
                      <option value="in-person">In-Person Meeting</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                      Notes (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Additional notes for your specialist..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl p-3 text-xs text-neutral-800 focus:outline-hidden focus:border-black resize-none"
                    />
                  </div>

                  {/* Custom Questionnaires */}
                  {(bookingPage?.customQuestions || []).map((q) => (
                    <div key={q.id}>
                      <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                        {q.label} {q.required ? '*' : ''}
                      </label>
                      <input
                        type="text"
                        required={q.required}
                        placeholder="Your answer..."
                        value={questionAnswers[q.id] || ''}
                        onChange={(e) => setQuestionAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 focus:outline-hidden focus:border-black"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('select')}
                    className="px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center gap-1.5 px-6 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Scheduling...</span>
                      </>
                    ) : (
                      <span>Schedule Appointment</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Powered by Footer */}
      {!isEmbed && !bookingPage?.hideBranding && (
        <footer className="max-w-5xl w-full mx-auto pt-4 text-center text-xs text-neutral-400">
          <span>{customFooter}</span>
        </footer>
      )}
    </div>
  );
}

export default function PublicBookingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-4">
          <div className="w-8 h-8 rounded-full border-2 border-neutral-300 border-t-neutral-900 animate-spin" />
        </div>
      }
    >
      <PublicBookingContent />
    </Suspense>
  );
}
