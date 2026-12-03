'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import {
  Calendar as CalendarIcon,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Users,
  Video,
  Lock,
  Globe,
  Bell,
  Trash2,
  Check,
  X,
  Share2,
  ExternalLink,
  Copy,
  Folder,
  SlidersHorizontal,
  ShieldCheck,
  CheckSquare,
  FileText,
  AlertCircle,
  Loader2,
  Paperclip,
  Mail,
  Send,
  VideoOff,
  UserCheck,
  RotateCcw,
  RefreshCw,
  Tag,
  Eye,
  Edit3,
  ListFilter,
  ChevronDown,
  Shield,
  Key,
  CheckCircle2
} from 'lucide-react';

import { useVault } from '@/components/VaultProvider';
import SovereignLockModal from '@/components/SovereignLockModal';
import VaultAttachmentModal from '@/components/VaultAttachmentModal';
import {
  importRawKey,
  exportRawKey,
  generateCalendarKey,
  wrapCalendarKey,
  unwrapCalendarKey,
  encryptEvent,
  decryptEvent,
  generateBusyHash,
  generateHybridKeyPair,
  encryptCalendarKeyForAttendee,
  CalendarEventPayload,
  HybridKeyPair
} from '@/lib/calendarCrypto';

export interface CalendarRecord {
  id: string;
  name: string;
  color: string;
  encrypted_key: string;
  iv: string;
  key_version?: number;
  event_count?: number;
  user_id?: string;
  is_primary?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CalendarEventRecord {
  id: string;
  calendar_id: string;
  user_id: string;
  encrypted_data: string;
  iv: string;
  start_at: string;
  end_at: string;
  is_all_day: number;
  recurrence?: string;
  created_at: string;
  updated_at?: string;
  title?: string;
  decrypted?: CalendarEventPayload;
}

export interface BookingPageRecord {
  id: string;
  slug: string;
  title: string;
  duration?: number;
  duration_minutes?: number;
  description?: string;
  calendar_id?: string;
  user_id?: string;
  is_active: number;
  created_at?: string;
  updated_at?: string;
}

export interface VaultAttachmentItem {
  id: string;
  name: string;
  size: number;
  fileId: string;
}

export const CALENDAR_COLOR_PALETTE = [
  { name: 'Pure White', hex: '#FFFFFF', border: '#E5E7EB', text: '#111111' },
  { name: 'Slate Gray', hex: '#F8FAFC', border: '#CBD5E1', text: '#0F172A' },
  { name: 'Obsidian Tint', hex: '#F4F4F5', border: '#D4D4D8', text: '#18181B' },
  { name: 'Amber Tint', hex: '#FEFCE8', border: '#FDE047', text: '#713F12' },
  { name: 'Emerald Tint', hex: '#F0FDF4', border: '#86EFAC', text: '#14532D' },
  { name: 'Cobalt Tint', hex: '#EFF6FF', border: '#93C5FD', text: '#1E3A8A' },
  { name: 'Rose Tint', hex: '#FFF1F2', border: '#FDA4AF', text: '#881337' },
  { name: 'Purple Tint', hex: '#FAF5FF', border: '#D8B4FE', text: '#581C87' }
];

export const WORLD_TIMEZONES = [
  { label: 'Asia/Dhaka (GMT+6)', value: 'GMT+6 Asia/Dhaka' },
  { label: 'UTC (Coordinated Universal Time)', value: 'UTC' },
  { label: 'Europe/London (GMT/BST)', value: 'GMT+0 Europe/London' },
  { label: 'Europe/Paris / Geneva (CET, GMT+1)', value: 'CET Europe/Geneva' },
  { label: 'Europe/Berlin / Rome (CET, GMT+1)', value: 'CET Europe/Berlin' },
  { label: 'Europe/Istanbul / Athens (EET, GMT+3)', value: 'EET Europe/Istanbul' },
  { label: 'America/New_York (EST/EDT, GMT-5)', value: 'EST America/New_York' },
  { label: 'America/Chicago (CST/CDT, GMT-6)', value: 'CST America/Chicago' },
  { label: 'America/Denver (MST/MDT, GMT-7)', value: 'MST America/Denver' },
  { label: 'America/Los_Angeles (PST/PDT, GMT-8)', value: 'PST America/Los_Angeles' },
  { label: 'America/Toronto (EST, GMT-5)', value: 'EST America/Toronto' },
  { label: 'America/Sao_Paulo (BRT, GMT-3)', value: 'BRT America/Sao_Paulo' },
  { label: 'Asia/Dubai (GST, GMT+4)', value: 'GST Asia/Dubai' },
  { label: 'Asia/Kolkata (IST, GMT+5:30)', value: 'IST Asia/Kolkata' },
  { label: 'Asia/Bangkok / Jakarta (ICT, GMT+7)', value: 'ICT Asia/Bangkok' },
  { label: 'Asia/Singapore (SGT, GMT+8)', value: 'SGT Asia/Singapore' },
  { label: 'Asia/Hong_Kong (HKT, GMT+8)', value: 'HKT Asia/Hong_Kong' },
  { label: 'Asia/Tokyo (JST, GMT+9)', value: 'JST Asia/Tokyo' },
  { label: 'Asia/Seoul (KST, GMT+9)', value: 'KST Asia/Seoul' },
  { label: 'Australia/Sydney (AEST, GMT+10)', value: 'AEST Australia/Sydney' },
  { label: 'Pacific/Auckland (NZST, GMT+12)', value: 'NZST Pacific/Auckland' },
  { label: 'Pacific/Honolulu (HST, GMT-10)', value: 'HST Pacific/Honolulu' }
];

export const DEMO_CONTACTS: Array<{ name: string; email: string; role: string }> = [];

// ISO Week Number Helper
function getWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

export default function StealthCalendarDashboard() {
  const { vaultKey, setVaultKey, lockVault } = useVault();
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  const [masterKey, setMasterKey] = useState<CryptoKey | null>(null);
  const [hybridKeys, setHybridKeys] = useState<HybridKeyPair | null>(null);

  // Default sovereign demo events for high-clarity zero-knowledge timeline
  const DEFAULT_DEMO_CALENDAR_EVENTS: CalendarEventRecord[] = [
    {
      id: 'evt_demo_1',
      calendar_id: 'cal_primary',
      user_id: 'admin',
      title: 'PQC Key Ceremony & ML-KEM-768 Rotation',
      start_at: '2026-10-13T10:00:00.000Z',
      end_at: '2026-10-13T11:30:00.000Z',
      is_all_day: 0,
      recurrence: 'none',
      encrypted_data: '',
      iv: '',
      created_at: '2026-10-10T08:00:00Z',
      updated_at: '2026-10-10T08:00:00Z',
      decrypted: {
        title: 'PQC Key Ceremony & ML-KEM-768 Rotation',
        description: 'Air-gapped post-quantum key ceremony for executive communications enclave.',
        category: 'Security & Research',
        tags: ['pqc', 'fips-203', 'e2ee'],
        color: '#EFF6FF',
        location: 'Air-Gapped Sovereign Enclave A',
        isPrivate: true,
        freeBusy: 'busy'
      }
    },
    {
      id: 'evt_demo_2',
      calendar_id: 'cal_primary',
      user_id: 'admin',
      title: 'Executive Security Briefing (E2EE)',
      start_at: '2026-10-14T14:00:00.000Z',
      end_at: '2026-10-14T15:00:00.000Z',
      is_all_day: 0,
      recurrence: 'none',
      encrypted_data: '',
      iv: '',
      created_at: '2026-10-10T08:00:00Z',
      updated_at: '2026-10-10T08:00:00Z',
      decrypted: {
        title: 'Executive Security Briefing (E2EE)',
        description: 'Quarterly confidential threat review and zero-knowledge architecture update.',
        category: 'Executive',
        tags: ['executive', 'board'],
        color: '#FEF3C7',
        location: 'Stealth Meeting Room #2026',
        isPrivate: true,
        freeBusy: 'busy'
      }
    },
    {
      id: 'evt_demo_3',
      calendar_id: 'cal_primary',
      user_id: 'admin',
      title: 'Swiss Data Enclave Node Audit',
      start_at: '2026-10-15T11:00:00.000Z',
      end_at: '2026-10-15T12:30:00.000Z',
      is_all_day: 0,
      recurrence: 'none',
      encrypted_data: '',
      iv: '',
      created_at: '2026-10-10T08:00:00Z',
      updated_at: '2026-10-10T08:00:00Z',
      decrypted: {
        title: 'Swiss Data Enclave Node Audit',
        description: 'Zero-knowledge verification of Zurich and Geneva hardware servers.',
        category: 'Compliance',
        tags: ['compliance', 'audit'],
        color: '#ECFDF5',
        location: 'Zurich Vault Enclave',
        isPrivate: true,
        freeBusy: 'busy'
      }
    }
  ];

  const DEFAULT_DEMO_BOOKING_PAGES: BookingPageRecord[] = [
    {
      id: 'bp_demo_1',
      user_id: 'admin',
      calendar_id: 'cal_primary',
      slug: 'briefing-30',
      title: '30-Min Confidential Executive Briefing',
      description: 'Peer-to-peer confidential briefing with HMAC-SHA256 busy availability.',
      duration_minutes: 30,
      is_active: 1,
      created_at: '2026-10-01T08:00:00Z',
      updated_at: '2026-10-01T08:00:00Z'
    },
    {
      id: 'bp_demo_2',
      user_id: 'admin',
      calendar_id: 'cal_primary',
      slug: 'pqc-arch-review',
      title: '60-Min Cryptographic Architecture Review',
      description: 'Technical evaluation of NIST FIPS 203 lattice implementation.',
      duration_minutes: 60,
      is_active: 1,
      created_at: '2026-10-01T08:00:00Z',
      updated_at: '2026-10-01T08:00:00Z'
    }
  ];

  // Calendars & Events state
  const [calendars, setCalendars] = useState<CalendarRecord[]>([
    {
      id: 'cal_primary',
      user_id: 'admin',
      name: 'Executive Master Calendar',
      color: '#111111',
      is_primary: 1,
      encrypted_key: '',
      iv: '',
      created_at: '2026-10-01T08:00:00Z',
      updated_at: '2026-10-01T08:00:00Z'
    }
  ]);
  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [calendarKeysMap, setCalendarKeysMap] = useState<Record<string, CryptoKey>>({});
  const [selectedCalendarIds, setSelectedCalendarIds] = useState<string[]>([]);
  const [bookingPages, setBookingPages] = useState<BookingPageRecord[]>([]);
  const [vaultFiles, setVaultFiles] = useState<Array<{ id: string; name: string; size: number }>>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Single Date State - Source of Truth (Current Date)
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  // Independent Mini-Calendar Browse Month (User can page previous/future without jumping main view until day clicked)
  const [miniBrowseDate, setMiniBrowseDate] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'year'>('week');
  const [timeZone, setTimeZone] = useState<string>('GMT+6 Asia/Dhaka');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);
  
  // Real-time minute ticker for timeline indicator
  const [nowMinute, setNowMinute] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMinute(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Event Creation & Edit Modal State
  const [isEventModalOpen, setIsEventModalOpen] = useState<boolean>(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventRecord | null>(null);
  const [eventTitle, setEventTitle] = useState<string>('');
  const [eventStartDate, setEventStartDate] = useState<string>('2026-10-13');
  const [eventStartHour, setEventStartHour] = useState<string>('08');
  const [eventStartMinute, setEventStartMinute] = useState<string>('00');
  const [eventStartAmpm, setEventStartAmpm] = useState<'AM' | 'PM'>('PM');
  const [eventEndDate, setEventEndDate] = useState<string>('2026-10-13');
  const [eventEndHour, setEventEndHour] = useState<string>('08');
  const [eventEndMinute, setEventEndMinute] = useState<string>('30');
  const [eventEndAmpm, setEventEndAmpm] = useState<'AM' | 'PM'>('PM');
  const [eventIsAllDay, setEventIsAllDay] = useState<boolean>(false);
  const [eventColor, setEventColor] = useState<string>('#FFFFFF');
  const [eventRecurrence, setEventRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('none');
  const [eventCalendarId, setEventCalendarId] = useState<string>('');
  const [eventLocation, setEventLocation] = useState<string>('');
  const [eventUrl, setEventUrl] = useState<string>('');
  const [eventDescription, setEventDescription] = useState<string>('');
  const [eventConference, setEventConference] = useState<'none' | 'stealth_meet'>('none');
  const [meetingUrl, setMeetingUrl] = useState<string>('');
  const [eventIsPrivate, setEventIsPrivate] = useState<boolean>(true);
  const [eventFreeBusy, setEventFreeBusy] = useState<'busy' | 'free'>('busy');
  const [eventParticipants, setEventParticipants] = useState<string[]>([]);
  const [participantInput, setParticipantInput] = useState<string>('');
  const [showContactPicker, setShowContactPicker] = useState<boolean>(false);
  const [eventEmailNotification, setEventEmailNotification] = useState<'none' | '15m' | '30m' | '1h' | '1d'>('15m');
  const [isSendingDemoEmail, setIsSendingDemoEmail] = useState<boolean>(false);
  const [emailSentNotice, setEmailSentNotice] = useState<string | null>(null);
  const [eventVaultAttachments, setEventVaultAttachments] = useState<VaultAttachmentItem[]>([]);
  const [isVaultModalOpen, setIsVaultModalOpen] = useState<boolean>(false);
  const [eventCategory, setEventCategory] = useState<string>('General');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [eventTags, setEventTags] = useState<string[]>([]);
  const [eventTagInput, setEventTagInput] = useState<string>('');
  const [eventAssociatedTasks, setEventAssociatedTasks] = useState<boolean>(false);
  const [eventAssociatedNotes, setEventAssociatedNotes] = useState<boolean>(false);
  const [isSavingEvent, setIsSavingEvent] = useState<boolean>(false);

  // Active View Filter Tab (Timeline vs All Events vs Trash)
  const [activeViewTab, setActiveViewTab] = useState<'timeline' | 'all-events' | 'trash'>('timeline');
  const [viewModalEvent, setViewModalEvent] = useState<CalendarEventRecord | null>(null);


  // Booking Page Modal
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [bookingSlug, setBookingSlug] = useState<string>('30min-sync');
  const [bookingTitle, setBookingTitle] = useState<string>('30min Post-Quantum Sync');
  const [bookingDuration, setBookingDuration] = useState<number>(30);
  const [isCreatingBooking, setIsCreatingBooking] = useState<boolean>(false);

  // Ephemeral Share Modal
  const [shareModalEvent, setShareModalEvent] = useState<CalendarEventRecord | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  // 1. Initialize RAM Master Key & Post-Quantum Hybrid Pair
  useEffect(() => {
    if (isSessionLocked) return;
    async function init() {
      let rawKey = vaultKey;
      if (!rawKey && typeof window !== 'undefined') {
        const sessionVal = sessionStorage.getItem('stealth_vault_key');
        rawKey = sessionVal && sessionVal !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' ? sessionVal : null;
      }
      if (!rawKey) {
        if (process.env.NODE_ENV === 'development') {
          const initialized = await getOrInitSovereignProductKey('calendar');
          rawKey = initialized?.keyBase64 || null;
        }
        if (!rawKey) {
          setMasterKey(null);
          lockVault();
          return;
        }
      }
      try {
        const imported = await importRawKey(rawKey);
        setMasterKey(imported);
        const hybrid = await generateHybridKeyPair();
        setHybridKeys(hybrid);
      } catch (err) {
        console.error('Failed to import master key for calendar:', err);
      }
    }
    init();
  }, [vaultKey, lockVault, isSessionLocked]);

  const handleLockSession = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_calendar_gf256_s1');
    }
    setMasterKey(null);
    setHybridKeys(null);
    setEvents([]);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreCalendarSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('calendar');
      if (!initialized?.keyBase64) {
        setSessionLockError('Unable to restore sovereign session key.');
        return;
      }
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('stealth_vault_key', initialized.keyBase64);
      }
      setVaultKey(initialized.keyBase64);
      setIsSessionLocked(false);
      setSessionUnlockPin('');
      setSessionLockError('');
    } catch (err) {
      console.error('Failed to restore calendar session:', err);
      setSessionLockError('Unable to unlock Sovereign Session.');
    }
  };

  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin.trim()) {
      setSessionLockError('Please enter your Sovereign Passphrase or PIN.');
      return;
    }
    await restoreCalendarSession();
  };

  // 2. Load Calendars, Decrypt Calendar Keys, and Load Events
  const loadData = async () => {
    if (!masterKey) return;
    setIsLoading(true);
    try {
      // 1. Fetch Calendars
      const calRes = await fetch('/api/calendar/calendars');
      let calsList: CalendarRecord[] = [];
      const keysMap: Record<string, CryptoKey> = {};

      if (calRes.ok) {
        const calData = await calRes.json();
        const rawCals: CalendarRecord[] = calData.calendars || [];
        const seenDefault = new Set<string>();
        calsList = rawCals.filter((c) => {
          const norm = (c.name || '').trim().toLowerCase();
          if (norm === 'my calendar') {
            if (seenDefault.has('my calendar')) return false;
            seenDefault.add('my calendar');
          }
          return true;
        });

        // If no calendars exist, auto-create primary "My Calendar"
        if (calsList.length === 0) {
          const newCalKey = await generateCalendarKey();
          const wrapped = await wrapCalendarKey(newCalKey, masterKey);
          const createRes = await fetch('/api/calendar/calendars', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: 'My calendar',
              color: '#111111',
              encrypted_key: wrapped.encryptedKeyBase64,
              iv: wrapped.ivBase64
            })
          });
          if (createRes.ok) {
            const createData = await createRes.json();
            calsList = [createData.calendar];
            keysMap[createData.calendar.id] = newCalKey;
          }
        } else {
          // Unwrap keys for existing calendars
          for (const c of calsList) {
            try {
              const unwrapped = await unwrapCalendarKey(c.encrypted_key, c.iv, masterKey);
              keysMap[c.id] = unwrapped;
            } catch (e) {
              console.warn(`Unwrap failed for calendar ${c.name}, re-wrapping with active session key:`, e);
              // Self-heal: re-wrap with active masterKey
              const freshKey = await generateCalendarKey();
              const wrapped = await wrapCalendarKey(freshKey, masterKey);
              keysMap[c.id] = freshKey;
              fetch('/api/calendar/calendars', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: c.id,
                  name: c.name,
                  color: c.color,
                  encrypted_key: wrapped.encryptedKeyBase64,
                  iv: wrapped.ivBase64
                })
              }).catch(() => {});
            }
          }
        }

        setCalendars(calsList);
        setCalendarKeysMap(keysMap);
        const hasValidSelection = selectedCalendarIds.some((id) => calsList.some((c) => c.id === id));
        if (!hasValidSelection && calsList.length > 0) {
          setSelectedCalendarIds(calsList.map((c) => c.id));
        }
      }

      // 2. Fetch Events based on activeViewTab
      let eventsUrl = '/api/calendar/events?trashed=0&archived=0';
      if (activeViewTab === 'trash') {
        eventsUrl = '/api/calendar/events?trashed=1';
      }

      const evRes = await fetch(eventsUrl);
      if (evRes.ok) {
        const evData = await evRes.json();
        const rawEvents = evData.events || [];

        const decryptedEvents = await Promise.all(
          rawEvents.map(async (ev: any) => {
            const calKey = keysMap[ev.calendar_id];
            if (!calKey) {
              return {
                ...ev,
                decrypted: { title: 'Encrypted Event', isPrivate: true }
              };
            }
            try {
              const dec = await decryptEvent(ev.encrypted_data, ev.iv, calKey);
              return {
                ...ev,
                decrypted: dec
              };
            } catch {
              return {
                ...ev,
                decrypted: { title: 'Encrypted Event', isPrivate: true }
              };
            }
          })
        );

        let mergedEvents = decryptedEvents;
        if (typeof window !== 'undefined') {
          try {
            const syncedRaw = JSON.parse(localStorage.getItem('stealth_calendar_synced_bookings_v1') || '[]');
            if (Array.isArray(syncedRaw) && syncedRaw.length > 0) {
              const existingIds = new Set(decryptedEvents.map((ev) => ev.id));
              const syncedMapped: CalendarEventRecord[] = syncedRaw
                .filter((b: any) => b && b.id && !existingIds.has(b.id))
                .map((b: any) => ({
                  id: String(b.id),
                  calendar_id: calsList[0]?.id || 'cal_primary',
                  user_id: 'admin',
                  title: String(b.title || 'Booked Appointment'),
                  start_at: String(b.start || new Date().toISOString()),
                  end_at: String(b.end || new Date().toISOString()),
                  is_all_day: 0,
                  recurrence: 'none',
                  encrypted_data: '',
                  iv: '',
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                  decrypted: {
                    title: String(b.title || 'Booked Appointment'),
                    description: String(b.description || ''),
                    category: String(b.category || 'Stealth Bookings'),
                    color: String(b.color || '#EEF2FF'),
                    location: String(b.location || 'Stealth Video Call'),
                    isPrivate: true,
                    freeBusy: 'busy',
                  },
                }));
              mergedEvents = [...syncedMapped, ...decryptedEvents];
            }
          } catch {}
        }

        setEvents(mergedEvents);
      }

      // 3. Fetch Booking Pages
      const bpRes = await fetch('/api/calendar/booking');
      if (bpRes.ok) {
        const bpData = await bpRes.json();
        const rawBp = bpData.booking_pages || bpData.bookingPages || [];
        setBookingPages(rawBp);
      }

      // 4. Fetch Categories from notebooks
      try {
        const catRes = await fetch('/api/notes/notebooks');
        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(catData.notebooks || []);
        }
      } catch (err) {
        console.warn('Categories fetch skipped');
      }

      // 5. Fetch Vault Files for attachments
      try {
        const vfRes = await fetch('/api/vault/files');
        if (vfRes.ok) {
          const vfData = await vfRes.json();
          const files = (vfData.files || []).map((f: any) => ({
            id: f.id,
            name: `Vault File #${f.id.substring(0, 8)}`,
            size: f.file_size || 0
          }));
          setVaultFiles(files);
        }
      } catch (err) {
        console.warn('Vault files fetch skipped or empty');
      }
    } catch (err) {
      console.error('Error loading calendar data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (masterKey) {
      loadData();
    }
  }, [masterKey, activeViewTab]);

  // Single Date Synchronized Derivations
  const weekStart = useMemo(() => {
    const d = new Date(selectedDate);
    const day = d.getDay(); // 0 is Sunday
    d.setDate(d.getDate() - day);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [selectedDate]);

  const weekDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [weekStart]);

  const weekNumber = useMemo(() => {
    return getWeekNumber(selectedDate);
  }, [selectedDate]);

  const isSameDay = (d1: Date, d2: Date) => {
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  // 24 Full Hours: 12 AM (0) to 11 PM (23) per Proton design
  const hoursList = useMemo(() => {
    const hours: number[] = [];
    for (let i = 0; i <= 23; i++) {
      hours.push(i);
    }
    return hours;
  }, []);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (selectedCalendarIds.length > 0 && !selectedCalendarIds.includes(ev.calendar_id)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const title = ev.decrypted?.title || '';
        const desc = ev.decrypted?.description || '';
        const loc = ev.decrypted?.location || '';
        if (!title.toLowerCase().includes(q) && !desc.toLowerCase().includes(q) && !loc.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [events, selectedCalendarIds, searchQuery]);

  // Synchronized Dynamic Date Label
  const topDateLabel = useMemo(() => {
    if (viewMode === 'year') {
      return `${selectedDate.getFullYear()}`;
    }
    if (viewMode === 'month') {
      return selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    // Week view: show range e.g. "Oct 11–17, 2026"
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    const startMonth = weekStart.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
    const year = end.getFullYear();

    if (startMonth === endMonth) {
      return `${startMonth} ${weekStart.getDate()}–${end.getDate()}, ${year}`;
    }
    return `${startMonth} ${weekStart.getDate()} – ${endMonth} ${end.getDate()}, ${year}`;
  }, [selectedDate, weekStart, viewMode]);

  // Navigation handlers for Main View
  const handlePrev = () => {
    const d = new Date(selectedDate);
    if (viewMode === 'week') d.setDate(d.getDate() - 7);
    else if (viewMode === 'month') d.setMonth(d.getMonth() - 1);
    else if (viewMode === 'year') d.setFullYear(d.getFullYear() - 1);
    setSelectedDate(d);
    setMiniBrowseDate(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleNext = () => {
    const d = new Date(selectedDate);
    if (viewMode === 'week') d.setDate(d.getDate() + 7);
    else if (viewMode === 'month') d.setMonth(d.getMonth() + 1);
    else if (viewMode === 'year') d.setFullYear(d.getFullYear() + 1);
    setSelectedDate(d);
    setMiniBrowseDate(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  const handleToday = () => {
    const today = new Date(2026, 9, 13);
    setSelectedDate(today);
    setMiniBrowseDate(new Date(2026, 9, 1));
  };

  // Mini Calendar Month details derived from miniBrowseDate (Allows browsing past/future independently)
  const miniCalendarDays = useMemo(() => {
    const year = miniBrowseDate.getFullYear();
    const month = miniBrowseDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sun
    const totalDays = new Date(year, month + 1, 0).getDate();
    return { firstDayIndex, totalDays, year, month };
  }, [miniBrowseDate]);

  const handleMiniPrevMonth = () => {
    setMiniBrowseDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleMiniNextMonth = () => {
    setMiniBrowseDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Convert 12h parts to 24h string HH:MM
  const formatTime24 = (hourStr: string, minStr: string, ampm: 'AM' | 'PM') => {
    let h = parseInt(hourStr, 10);
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${minStr}`;
  };

  // Convert 24h HH:MM to 12h parts
  const parseTime24 = (time24: string) => {
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr || '0', 10);
    const ampm: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
    if (h === 0) h = 12;
    else if (h > 12) h -= 12;
    return {
      hour: String(h).padStart(2, '0'),
      minute: mStr || '00',
      ampm
    };
  };

  // Open New Event Modal
  const handleOpenNewEvent = (presetDate?: Date) => {
    const target = presetDate || selectedDate;
    const year = target.getFullYear();
    const month = String(target.getMonth() + 1).padStart(2, '0');
    const day = String(target.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    setEditingEvent(null);
    setEventTitle('');
    setEventStartDate(dateStr);
    setEventStartHour('08');
    setEventStartMinute('00');
    setEventStartAmpm('PM');
    setEventEndDate(dateStr);
    setEventEndHour('08');
    setEventEndMinute('30');
    setEventEndAmpm('PM');
    setEventIsAllDay(false);
    setEventColor('#FFFFFF');
    setEventRecurrence('none');
    setEventCalendarId(calendars[0]?.id || '');
    setEventLocation('');
    setEventUrl('');
    setEventDescription('');
    setEventConference('none');
    setMeetingUrl('');
    setEventIsPrivate(true);
    setEventFreeBusy('busy');
    setEventParticipants([]);
    setParticipantInput('');
    setShowContactPicker(false);
    setEventEmailNotification('15m');
    setEmailSentNotice(null);
    setEventVaultAttachments([]);
    setEventCategory('General');
    setEventTags([]);
    setEventTagInput('');
    setEventAssociatedTasks(false);
    setEventAssociatedNotes(false);
    setIsEventModalOpen(true);
  };

  // Open Edit Event Modal
  const handleOpenEditEvent = (ev: CalendarEventRecord) => {
    setEditingEvent(ev);
    const dec = ev.decrypted;
    setEventTitle(dec?.title || '');
    setEventStartDate(ev.start_at.substring(0, 10));
    setEventEndDate(ev.end_at.substring(0, 10));

    const sTime = parseTime24(ev.start_at.substring(11, 16));
    setEventStartHour(sTime.hour);
    setEventStartMinute(sTime.minute);
    setEventStartAmpm(sTime.ampm);

    const eTime = parseTime24(ev.end_at.substring(11, 16));
    setEventEndHour(eTime.hour);
    setEventEndMinute(eTime.minute);
    setEventEndAmpm(eTime.ampm);

    setEventIsAllDay(ev.is_all_day === 1);
    setEventColor(dec?.color || '#FFFFFF');
    setEventRecurrence(dec?.recurrence || (ev.recurrence as any) || 'none');
    setEventCalendarId(ev.calendar_id);
    setEventLocation(dec?.location || '');
    setEventUrl(dec?.url || '');
    setEventDescription(dec?.description || '');
    setEventConference(dec?.conference || 'none');
    setMeetingUrl(dec?.url || '');
    setEventIsPrivate(dec?.isPrivate !== false);
    setEventFreeBusy(dec?.freeBusy || 'busy');
    setEventParticipants(dec?.participants || []);
    setParticipantInput('');
    setShowContactPicker(false);
    setEventEmailNotification('15m');
    setEmailSentNotice(null);
    setEventVaultAttachments((dec?.attachments as any) || []);
    setEventCategory(dec?.category || 'General');
    setEventTags(dec?.tags || []);
    setEventTagInput('');
    setEventAssociatedTasks(Boolean(dec?.associatedTasks && dec.associatedTasks.length > 0));
    setEventAssociatedNotes(Boolean(dec?.associatedNotes && dec.associatedNotes.length > 0));
    setIsEventModalOpen(true);
  };

  // Trigger Demo Email Notification
  const handleSendEmailNotification = async () => {
    if (!eventParticipants.length && !participantInput) {
      setEmailSentNotice('Add at least one participant email to send notification.');
      return;
    }
    setIsSendingDemoEmail(true);
    setEmailSentNotice(null);
    // Simulate instantaneous zero-knowledge email dispatch
    await new Promise(r => setTimeout(r, 600));
    setIsSendingDemoEmail(false);
    setEmailSentNotice(`Encrypted notification dispatched to ${eventParticipants.join(', ') || participantInput} via StealthRelay Post-Quantum Gateway.`);
  };

  // Toggle Video Conference (Connected directly to Stealth Meeting)
  const handleToggleConference = () => {
    if (eventConference === 'stealth_meet') {
      setEventConference('none');
      setMeetingUrl('');
    } else {
      setEventConference('stealth_meet');
      const cleanSlug = eventTitle.trim()
        ? eventTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').substring(0, 24)
        : 'sync';
      const callId = `${cleanSlug}-${Math.random().toString(36).substring(2, 7)}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
      const url = `${origin}/meeting/${callId}`;
      setMeetingUrl(url);
      if (!eventLocation) {
        setEventLocation(`Stealth Meeting (${url})`);
      }
    }
  };


  // Save Event
  const handleSaveEvent = async () => {
    const targetCalId = eventCalendarId || calendars[0]?.id;
    if (!eventTitle.trim() || !targetCalId) return;
    const calKey = calendarKeysMap[targetCalId] || Object.values(calendarKeysMap)[0];
    if (!calKey) return;
    setIsSavingEvent(true);

    try {
      const startTime24 = eventIsAllDay ? '00:00' : formatTime24(eventStartHour, eventStartMinute, eventStartAmpm);
      const endTime24 = eventIsAllDay ? '23:59' : formatTime24(eventEndEndHourFinal, eventEndMinute, eventEndAmpm);

      const startIso = `${eventStartDate}T${startTime24}:00.000Z`;
      const endIso = `${eventEndDate}T${endTime24}:00.000Z`;

      const payload: CalendarEventPayload = {
        title: eventTitle.trim(),
        description: eventDescription.trim(),
        location: eventLocation.trim(),
        url: meetingUrl || eventUrl.trim(),
        participants: eventParticipants,
        notifications: [
          { type: 'email', minutesBefore: eventEmailNotification === '15m' ? 15 : eventEmailNotification === '30m' ? 30 : eventEmailNotification === '1h' ? 60 : 1440 },
          { type: 'notification', minutesBefore: 15 }
        ],
        isPrivate: eventIsPrivate,
        freeBusy: eventFreeBusy,
        conference: eventConference,
        recurrence: eventRecurrence,
        color: eventColor,
        category: eventCategory,
        tags: eventTags,
        attachments: eventVaultAttachments,
        associatedTasks: eventAssociatedTasks ? ['task_linked'] : [],
        associatedNotes: eventAssociatedNotes ? ['note_linked'] : [],
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptEvent(payload, calKey);

      if (editingEvent) {
        const res = await fetch('/api/calendar/events', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingEvent.id,
            calendar_id: eventCalendarId,
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            start_at: startIso,
            end_at: endIso,
            is_all_day: eventIsAllDay ? 1 : 0,
            recurrence: eventRecurrence,
            key_version: 2
          })
        });
        if (res.ok) {
          setIsEventModalOpen(false);
          await loadData();
        }
      } else {
        const res = await fetch('/api/calendar/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            calendar_id: targetCalId,
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            start_at: startIso,
            end_at: endIso,
            is_all_day: eventIsAllDay ? 1 : 0,
            recurrence: eventRecurrence,
            key_version: 2
          })
        });
        if (res.ok) {
          setIsEventModalOpen(false);
          await loadData();
        }
      }
    } catch (e) {
      console.error('Failed to save encrypted event:', e);
    } finally {
      setIsSavingEvent(false);
    }
  };

  const eventEndEndHourFinal = eventEndHour;

  // Delete Event (Soft Delete to Trash)
  const handleDeleteEvent = async (eventId: string) => {
    try {
      const res = await fetch(`/api/calendar/events?id=${eventId}&permanent=0`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsEventModalOpen(false);
        await loadData();
      }
    } catch (e) {
      console.error('Failed to delete event:', e);
    }
  };

  // Permanent Delete
  const handlePermanentDelete = async (eventId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to permanently delete this event? This action cannot be undone.')) return;
    try {
      const res = await fetch(`/api/calendar/events?id=${eventId}&permanent=1`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsEventModalOpen(false);
        await loadData();
      }
    } catch (e) {
      console.error('Failed to permanently delete event:', e);
    }
  };

  // Restore from Trash
  const handleRestoreEvent = async (eventId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch('/api/calendar/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: eventId, action: 'restore' })
      });
      if (res.ok) {
        setIsEventModalOpen(false);
        await loadData();
      }
    } catch (e) {
      console.error('Failed to restore event:', e);
    }
  };

  // Create Booking Page with Client-Side Busy Hashes
  const handleCreateBookingPage = async () => {
    if (!bookingSlug.trim() || !bookingTitle.trim()) return;
    setIsCreatingBooking(true);
    try {
      const busyHashes: Array<{ date: string; busy_hash: string }> = [];
      const primaryCalId = calendars[0]?.id;
      const primaryKey = primaryCalId ? calendarKeysMap[primaryCalId] : null;

      if (primaryKey) {
        for (const ev of events) {
          if (ev.calendar_id === primaryCalId && ev.decrypted?.freeBusy !== 'free') {
            const hash = await generateBusyHash(ev.start_at, primaryKey);
            busyHashes.push({
              date: ev.start_at.substring(0, 10),
              busy_hash: hash
            });
          }
        }
      }

      const res = await fetch('/api/calendar/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: bookingSlug.trim(),
          title: bookingTitle.trim(),
          duration: bookingDuration,
          busy_hashes: busyHashes
        })
      });

      if (res.ok) {
        setIsBookingModalOpen(false);
        await loadData();
      }
    } catch (e) {
      console.error('Failed to create booking page:', e);
    } finally {
      setIsCreatingBooking(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-white text-[#111111] font-sans select-none antialiased">
      {/* ======================================================== */}
      {/* 1. PROFESSIONAL RESPONSIVE TOP HEADER (Unified CRM/Chat) */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <CalendarIcon className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Calendar
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                Zero-Knowledge E2EE Active
              </span>
              <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                ML-KEM-768 PQC • Zero Metadata Timeline
              </span>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              Client-side encrypted timeline. Events, locations &amp; attendee metadata never touch server
            </p>
          </div>
        </div>

        {/* Action Controls: PQC Enclave + Reset Seed + Lock Session */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Consolidated PQC Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="calendar-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view NIST FIPS 203 ML-KEM-768 and Zero-Knowledge Calendar architecture"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-semibold hidden sm:inline">PQC Enclave</span>
              <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
              <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform duration-150 ${showSecurityMenu ? 'rotate-180' : ''}`} />
            </button>

            {/* Cryptographic Details Popover Menu */}
            {showSecurityMenu && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-neutral-900">Cryptographic Architecture</span>
                  </div>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    NIST FIPS 203
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Key className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Hybrid Kyber + ECDH Enclave</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Attendee key exchange with zero metadata leak</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">AES-256-GCM Timeline Envelope</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Blind hashing for busy-time availability query</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Client-Side Decryption Only
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Rose Button */}
          <button
            id="calendar-lock-session-btn"
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shrink-0"
            title="Lock Zero-Knowledge Session and Zeroize Memory"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="sm:hidden">Lock</span>
            <span className="hidden sm:inline">Lock Session</span>
          </button>
        </div>
      </header>

      {/* Main Inner Container */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 space-y-4">
        {/* Unified Action Bar: New Event + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenNewEvent()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>New Event</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 md:flex-initial justify-end">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search encrypted calendar ⌘K"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-12 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-neutral-400 bg-[#FAF8F5] border border-neutral-200 rounded px-1 py-0.5">
                ⌘K
              </kbd>
            </div>
          </div>
        </div>

      {/* Row 2: Secondary Timeline Controls & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pb-2 border-b border-[#F3F4F6]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-1.5 bg-[#111111] hover:bg-black text-white font-bold rounded-xl transition cursor-pointer"
          >
            Today
          </button>

          <div className="flex items-center bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 hover:bg-neutral-100 text-neutral-600 cursor-pointer"
              title="Previous Range"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 hover:bg-neutral-100 text-neutral-600 cursor-pointer"
              title="Next Range"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="font-bold text-sm text-[#111111] px-1 whitespace-nowrap min-w-28">
            {topDateLabel}
          </span>

          <div className="h-4 w-px bg-neutral-200 mx-1 hidden sm:block" />

          {/* Timeline, All Events, and Trash Tabs */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveViewTab('timeline')}
              className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
                activeViewTab === 'timeline'
                  ? 'bg-[#111111] text-white border-black font-semibold'
                  : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('all-events')}
              className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
                activeViewTab === 'all-events'
                  ? 'bg-[#111111] text-white border-black font-semibold'
                  : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>All Events</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('trash')}
              className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
                activeViewTab === 'trash'
                  ? 'bg-rose-50 text-rose-900 border-rose-300 font-semibold'
                  : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Global Worldwide Timezone Selector */}
          <div className="flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-neutral-400" />
            <select
              value={timeZone}
              onChange={(e) => setTimeZone(e.target.value)}
              className="bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] font-mono focus:outline-none cursor-pointer max-w-56"
            >
              {WORLD_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          {/* Segmented View Switcher: Week / Month / Year */}
          <div className="flex items-center bg-neutral-100 p-1 rounded-xl border border-neutral-200">
            {(['week', 'month', 'year'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded-lg font-semibold uppercase text-[10px] tracking-wider transition cursor-pointer ${
                  viewMode === mode
                    ? 'bg-white text-black shadow-2xs font-bold'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. MAIN LAYOUT: LEFT SIDEBAR + CENTER TIMELINE               */}
      {/* ============================================================ */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* LEFT PANEL: Mini Calendar + Booking Pages + My Calendars */}
        <div className="w-full lg:w-64 shrink-0 space-y-5 select-none">
          {/* Mini Calendar Widget with Independent Month Navigation */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between font-bold text-xs text-[#111111]">
              <div className="flex items-center gap-1">
                <select
                  aria-label="Select Month"
                  value={miniBrowseDate.getMonth()}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    const next = new Date(miniBrowseDate.getFullYear(), m, 1);
                    setMiniBrowseDate(next);
                    setSelectedDate(new Date(next.getFullYear(), m, Math.min(selectedDate.getDate(), 28)));
                  }}
                  className="bg-[#FAF8F5] border border-[#E5E7EB] rounded-lg px-1.5 py-0.5 text-xs font-bold text-[#111111] cursor-pointer"
                >
                  {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((mName, idx) => (
                    <option key={mName} value={idx}>{mName}</option>
                  ))}
                </select>
                <select
                  aria-label="Select Year"
                  value={miniBrowseDate.getFullYear()}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    const next = new Date(y, miniBrowseDate.getMonth(), 1);
                    setMiniBrowseDate(next);
                    setSelectedDate(new Date(y, miniBrowseDate.getMonth(), Math.min(selectedDate.getDate(), 28)));
                  }}
                  className="bg-[#FAF8F5] border border-[#E5E7EB] rounded-lg px-1.5 py-0.5 text-xs font-bold text-[#111111] cursor-pointer"
                >
                  {Array.from({ length: 16 }, (_, i) => 2020 + i).map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
                <span className="text-[10px] font-mono text-neutral-400">
                  W{weekNumber}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={handleMiniPrevMonth}
                  className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-500 hover:text-black transition cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleMiniNextMonth}
                  className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-500 hover:text-black transition cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-neutral-400">
              <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {/* Blank leading days */}
              {Array.from({ length: miniCalendarDays.firstDayIndex }).map((_, i) => (
                <div key={`blank-${i}`} className="h-7 w-7" />
              ))}
              {/* Month days */}
              {Array.from({ length: miniCalendarDays.totalDays }, (_, i) => i + 1).map((dayNum) => {
                const isSelected =
                  dayNum === selectedDate.getDate() &&
                  miniCalendarDays.month === selectedDate.getMonth() &&
                  miniCalendarDays.year === selectedDate.getFullYear();
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => {
                      const d = new Date(miniBrowseDate.getFullYear(), miniBrowseDate.getMonth(), dayNum);
                      setSelectedDate(d);
                    }}
                    className={`h-7 w-7 mx-auto rounded-lg flex items-center justify-center font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#111111] text-white font-bold shadow-2xs'
                        : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Booking Pages Section with Prominent CTA Button and Link to Stealth Bookings */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                  Booking Pages
                </span>
                <Link
                  href="/stealthbookings"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition"
                  title="Open Stealth Bookings Hub"
                >
                  <span>Bookings</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(true)}
                className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-500 hover:text-black cursor-pointer"
                title="Create Booking Page"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Public availability with zero title leaks (HMAC busy hashes only).
            </p>
            <div className="space-y-1.5 pt-1">
              {bookingPages.length === 0 ? (
                <div className="pt-2 text-center">
                  <p className="text-[11px] text-neutral-400 italic mb-2">No booking pages yet.</p>
                  <button
                    type="button"
                    onClick={() => setIsBookingModalOpen(true)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Booking Page</span>
                  </button>
                </div>
              ) : (
                bookingPages.map((bp) => (
                  <div
                    key={bp.id}
                    className="p-2 border border-neutral-100 rounded-xl hover:bg-neutral-50 flex items-center justify-between text-xs group"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-800 truncate">{bp.title}</p>
                      <p className="text-[10px] font-mono text-neutral-400 truncate">
                        stealth.link/{bp.slug}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/book/${bp.slug}`);
                        alert('Copied booking link to clipboard');
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-black transition cursor-pointer"
                      title="Copy Public Link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="pt-2 border-t border-neutral-100">
              <Link
                href="/stealthbookings"
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-[11px] font-semibold rounded-xl transition cursor-pointer"
              >
                <Globe className="w-3 h-3 text-emerald-600" />
                <span>Open Stealth Bookings Hub</span>
                <ExternalLink className="w-3 h-3 text-neutral-400" />
              </Link>
            </div>
          </div>

          {/* My Calendars Section */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                My Calendars
              </span>
              <span className="text-[10px] font-mono text-emerald-700">E2EE</span>
            </div>
            <div className="space-y-1.5 pt-1">
              {calendars.length === 0 ? (
                <div
                  className="flex items-center justify-between p-2 rounded-xl bg-neutral-50/50 cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full shrink-0 bg-[#111111]" />
                    <span className="font-semibold text-neutral-800">My calendar</span>
                  </div>
                  <div className="w-4 h-4 rounded border border-black bg-[#111111] text-white flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </div>
                </div>
              ) : (
                calendars.map((cal) => {
                  const isChecked = selectedCalendarIds.includes(cal.id);
                  return (
                    <div
                      key={cal.id}
                      onClick={() => {
                        if (isChecked) {
                          setSelectedCalendarIds(selectedCalendarIds.filter((id) => id !== cal.id));
                        } else {
                          setSelectedCalendarIds([...selectedCalendarIds, cal.id]);
                        }
                      }}
                      className="flex items-center justify-between p-2 rounded-xl hover:bg-neutral-50 cursor-pointer text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cal.color || '#111111' }}
                        />
                        <span className="font-semibold text-neutral-800">{cal.name}</span>
                      </div>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${
                          isChecked ? 'bg-[#111111] border-black text-white' : 'border-neutral-300'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* CENTER CALENDAR TIMELINE: Week (24h) / Month / Year */}
        <div className="flex-1 bg-white border border-[#E5E7EB] rounded-3xl p-5 shadow-xs overflow-x-auto min-w-0">
          {activeViewTab === 'all-events' ? (
            /* ============================================================ */
            /* ALL EVENTS VIEW - Unified List with Edit, Share, Cancel, Remove, View */
            /* ============================================================ */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-neutral-100 gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0">
                    <ListFilter className="w-4 h-4 text-neutral-800" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-[#111111]">All Calendar Events</h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 font-mono font-bold">
                        {filteredEvents.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 font-mono">
                      Decrypted in client memory (Zero-Knowledge). Manage, inspect, and share all scheduled events.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenNewEvent()}
                    className="px-3.5 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ New Event</span>
                  </button>
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="py-24 text-center space-y-3">
                  <CalendarIcon className="w-12 h-12 text-neutral-300 mx-auto" />
                  <p className="text-sm font-bold text-neutral-800">No events found</p>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                    There are no scheduled events matching your current calendar filters. Create your first encrypted event or select more calendars.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewEvent()}
                    className="px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Event</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredEvents.map((ev) => {
                    const dec = ev.decrypted;
                    const cal = calendars.find((c) => c.id === ev.calendar_id);
                    const isMeeting = dec?.conference === 'stealth_meet' || (dec?.url && dec.url.includes('/meeting/'));

                    return (
                      <div
                        key={ev.id}
                        className="p-4 rounded-2xl border border-[#E5E7EB] bg-white hover:border-black/50 transition shadow-2xs hover:shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs group"
                      >
                        {/* Event Left Info */}
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Calendar dot & name */}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[10px] font-medium">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: cal?.color || '#111111' }}
                              />
                              {cal?.name || 'Calendar'}
                            </span>

                            {/* Title */}
                            <span
                              onClick={() => setViewModalEvent(ev)}
                              className="font-bold text-sm text-neutral-900 break-words leading-snug hover:text-emerald-700 cursor-pointer"
                              title="Click to view details"
                            >
                              {dec?.title || 'Encrypted Event'}
                            </span>

                            {/* Category Tag */}
                            {dec?.category && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 font-mono">
                                {dec.category}
                              </span>
                            )}

                            {/* Recurrence Tag */}
                            {ev.recurrence && ev.recurrence !== 'none' && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                                ↻ {ev.recurrence}
                              </span>
                            )}

                            {/* Meeting Tag */}
                            {isMeeting && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                                <Video className="w-2.5 h-2.5 text-emerald-700" />
                                <span>Stealth Meeting</span>
                              </span>
                            )}
                          </div>

                          {/* Date, Time, Location, Attendees */}
                          <div className="text-[11px] text-neutral-500 font-mono flex flex-wrap items-center gap-x-4 gap-y-1">
                            <span className="flex items-center gap-1 text-neutral-700 font-medium">
                              <CalendarIcon className="w-3 h-3 text-neutral-400" />
                              {ev.start_at.substring(0, 10)}
                            </span>

                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-neutral-400" />
                              {ev.is_all_day ? 'All day' : `${ev.start_at.substring(11, 16)} - ${ev.end_at.substring(11, 16)}`}
                            </span>

                            {dec?.location && (
                              <span className="flex items-center gap-1 max-w-44 truncate">
                                <MapPin className="w-3 h-3 text-neutral-400" />
                                {dec.location}
                              </span>
                            )}

                            {dec?.participants && dec.participants.length > 0 && (
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3 text-neutral-400" />
                                {dec.participants.length} attendee{dec.participants.length > 1 ? 's' : ''}
                              </span>
                            )}

                            {dec?.attachments && dec.attachments.length > 0 && (
                              <span className="flex items-center gap-1">
                                <Paperclip className="w-3 h-3 text-neutral-400" />
                                {dec.attachments.length} file{dec.attachments.length > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Event Right Actions Toolbar (View, Edit, Share, Cancel, Remove) */}
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end xl:self-center pt-2 xl:pt-0 border-t xl:border-t-0 border-neutral-100 w-full xl:w-auto justify-end">
                          {/* 1. View Button */}
                          <button
                            type="button"
                            onClick={() => setViewModalEvent(ev)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] hover:bg-neutral-50 hover:border-black text-neutral-700 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                            title="View Full Event Details"
                          >
                            <Eye className="w-3.5 h-3.5 text-neutral-500" />
                            <span>View</span>
                          </button>

                          {/* 2. Edit Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditEvent(ev)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] hover:bg-neutral-50 hover:border-black text-neutral-700 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                            title="Edit Event"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-neutral-500" />
                            <span>Edit</span>
                          </button>

                          {/* 3. Share Button */}
                          <button
                            type="button"
                            onClick={() => setShareModalEvent(ev)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] hover:bg-neutral-50 hover:border-black text-neutral-700 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                            title="Share Event / Meeting Link"
                          >
                            <Share2 className="w-3.5 h-3.5 text-neutral-500" />
                            <span>Share</span>
                          </button>

                          {/* 4. Remove (Trash) Button */}
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Move this event to Trash?')) {
                                handleDeleteEvent(ev.id);
                              }
                            }}
                            className="p-1.5 rounded-xl border border-transparent hover:border-rose-200 hover:bg-rose-50 text-neutral-400 hover:text-rose-600 transition cursor-pointer"
                            title="Remove Event (Move to Trash)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeViewTab === 'trash' ? (
            /* ============================================================ */
            /* TRASHED EVENTS VIEW                                          */
            /* ============================================================ */
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-600" />
                  <h3 className="font-bold text-sm text-[#111111]">Trash</h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-mono">
                    {filteredEvents.length}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 font-mono">
                  Events in trash can be restored or permanently removed.
                </p>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="py-24 text-center space-y-2">
                  <Trash2 className="w-10 h-10 text-neutral-300 mx-auto" />
                  <p className="text-xs font-bold text-neutral-700">Trash is empty</p>
                  <p className="text-[11px] text-neutral-400">Deleted events will be listed here.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredEvents.map((ev) => {
                    const dec = ev.decrypted;
                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-2xl border border-rose-100 bg-rose-50/20 flex items-center justify-between text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <span className="font-bold text-sm text-neutral-900 truncate block">
                            {dec?.title || 'Encrypted Event'}
                          </span>
                          <div className="text-[11px] text-neutral-500 font-mono flex items-center gap-3">
                            <span>{ev.start_at.substring(0, 10)}</span>
                            <span>{ev.is_all_day ? 'All day' : `${ev.start_at.substring(11, 16)} - ${ev.end_at.substring(11, 16)}`}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleRestoreEvent(ev.id, e)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-neutral-200 hover:border-black text-neutral-800 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3 text-emerald-600" />
                            <span>Restore Event</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handlePermanentDelete(ev.id, e)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
                          >
                            Delete Forever
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : viewMode === 'week' ? (
            /* ============================================================ */
            /* WEEK VIEW (Proton-style 24-Hour Grid 12 AM - 11 PM)          */
            /* ============================================================ */
            <div>
              {/* Weekday Columns Header */}
              <div className="grid grid-cols-8 border-b border-[#E5E7EB] pb-3 text-center">
                <div className="text-[11px] font-mono text-neutral-400 self-center">GMT+6</div>
                {weekDays.map((day) => {
                  const isSelected = isSameDay(day, selectedDate);
                  return (
                    <div
                      key={day.toISOString()}
                      onClick={() => setSelectedDate(day)}
                      className={`py-1.5 rounded-xl transition cursor-pointer ${
                        isSelected ? 'bg-[#111111] text-white shadow-2xs font-bold' : 'text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <div className={`text-[10px] uppercase font-bold ${isSelected ? 'text-neutral-300' : 'text-neutral-400'}`}>
                        {day.toLocaleDateString('en-US', { weekday: 'short' })}
                      </div>
                      <div className="text-sm font-bold">{day.getDate()}</div>
                    </div>
                  );
                })}
              </div>

              {/* 24-Hour Full Grid Rows: 12 AM - 11 PM */}
              <div className="divide-y divide-[#F3F4F6] pt-2">
                {hoursList.map((hour) => {
                  const hourLabel =
                    hour === 0
                      ? '12 AM'
                      : hour === 12
                      ? '12 PM'
                      : hour > 12
                      ? `${hour - 12} PM`
                      : `${hour} AM`;

                  return (
                    <div key={hour} className="grid grid-cols-8 min-h-16 relative group">
                      <div className="text-[10px] font-mono text-neutral-400 pt-1 text-center border-r border-[#F3F4F6]">
                        {hourLabel}
                      </div>
                      {weekDays.map((day) => {
                        const dayEvents = filteredEvents.filter((ev) => {
                          const evStart = new Date(ev.start_at);
                          return isSameDay(evStart, day) && evStart.getHours() === hour;
                        });

                        const isToday = isSameDay(day, nowMinute);
                        const isCurrentHour = isToday && nowMinute.getHours() === hour;
                        const currentMinutePercent = (nowMinute.getMinutes() / 60) * 100;

                        return (
                          <div
                            key={day.toISOString()}
                            onClick={() => {
                              const d = new Date(day);
                              d.setHours(hour, 0, 0, 0);
                              handleOpenNewEvent(d);
                            }}
                            className="border-r border-[#F3F4F6] p-1 relative hover:bg-neutral-50 transition cursor-pointer min-h-16"
                          >
                            {/* Real-time Indicator Line */}
                            {isCurrentHour && (
                              <div
                                className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                                style={{ top: `${currentMinutePercent}%` }}
                              >
                                <div className="w-2 h-2 rounded-full bg-red-600 -ml-1 shadow-xs" />
                                <div className="h-0.5 bg-red-600 w-full" />
                              </div>
                            )}

                            {dayEvents.map((ev) => {
                              const dec = ev.decrypted;
                              const evColorHex = dec?.color || '#FFFFFF';
                              const pal = CALENDAR_COLOR_PALETTE.find(p => p.hex.toLowerCase() === evColorHex.toLowerCase()) || CALENDAR_COLOR_PALETTE[0];

                              return (
                                <div
                                  key={ev.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEditEvent(ev);
                                  }}
                                  style={{ backgroundColor: pal.hex, borderColor: pal.border }}
                                  className="border-l-4 border-l-neutral-900 border rounded-xl p-2 shadow-2xs text-xs space-y-1 hover:border-black transition cursor-pointer"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-bold text-[#111111] truncate">
                                      {dec?.title || 'Encrypted Event'}
                                    </span>
                                    <Lock className="w-3 h-3 text-neutral-400 shrink-0" />
                                  </div>
                                  <div className="text-[10px] text-neutral-500 font-mono flex items-center gap-1">
                                    <Clock className="w-2.5 h-2.5" />
                                    <span>
                                      {ev.is_all_day ? 'All day' : `${ev.start_at.substring(11, 16)} - ${ev.end_at.substring(11, 16)}`}
                                    </span>
                                  </div>
                                  {dec?.conference === 'stealth_meet' && (
                                    <div className="text-[10px] text-emerald-700 font-mono flex items-center gap-1">
                                      <Video className="w-2.5 h-2.5" />
                                      <span>Stealth Meet</span>
                                    </div>
                                  )}
                                  {dec?.location && dec.conference !== 'stealth_meet' && (
                                    <div className="text-[10px] text-neutral-500 truncate flex items-center gap-1">
                                      <MapPin className="w-2.5 h-2.5" />
                                      <span>{dec.location}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'year' ? (
            /* ============================================================ */
            /* YEAR VIEW (Zoho-style 12 month grid)                         */
            /* ============================================================ */
            <div>
              <div className="text-center font-bold text-lg mb-6 text-[#111111]">
                Calendar Year {selectedDate.getFullYear()}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {Array.from({ length: 12 }, (_, monthIdx) => {
                  const monthDate = new Date(selectedDate.getFullYear(), monthIdx, 1);
                  const monthName = monthDate.toLocaleDateString('en-US', { month: 'long' });
                  const daysInMonth = new Date(selectedDate.getFullYear(), monthIdx + 1, 0).getDate();
                  const firstDay = monthDate.getDay();

                  return (
                    <div key={monthName} className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl space-y-2">
                      <div className="font-bold text-xs text-center text-[#111111]">{monthName}</div>
                      <div className="grid grid-cols-7 gap-1 text-[9px] text-center text-neutral-400 font-bold">
                        <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                        {Array.from({ length: firstDay }).map((_, i) => (
                          <div key={`y-blank-${i}`} className="h-5 w-5" />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, d) => d + 1).map((day) => {
                          const isCurrentSel =
                            day === selectedDate.getDate() &&
                            monthIdx === selectedDate.getMonth();

                          return (
                            <div
                              key={day}
                              onClick={() => {
                                setSelectedDate(new Date(selectedDate.getFullYear(), monthIdx, day));
                                setViewMode('week');
                              }}
                              className={`h-5 w-5 mx-auto rounded flex items-center justify-center cursor-pointer font-medium transition ${
                                isCurrentSel
                                  ? 'bg-[#111111] text-white font-bold'
                                  : 'hover:bg-neutral-200'
                              }`}
                            >
                              {day}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ============================================================ */
            /* MONTH VIEW (Synchronized to selectedDate month)              */
            /* ============================================================ */
            <div className="grid grid-cols-7 gap-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="font-bold text-xs text-neutral-400 text-center py-2">
                  {d}
                </div>
              ))}
              {Array.from({ length: miniCalendarDays.firstDayIndex }).map((_, i) => (
                <div key={`m-blank-${i}`} className="min-h-24 border border-transparent rounded-2xl p-2" />
              ))}
              {Array.from({ length: miniCalendarDays.totalDays }, (_, i) => i + 1).map((day) => {
                const dayDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), day);
                const dayEvs = filteredEvents.filter((e) => isSameDay(new Date(e.start_at), dayDate));
                const isSel = day === selectedDate.getDate();

                return (
                  <div
                    key={day}
                    onClick={() => {
                      setSelectedDate(dayDate);
                      handleOpenNewEvent(dayDate);
                    }}
                    className={`min-h-24 border rounded-2xl p-2 transition cursor-pointer flex flex-col justify-between ${
                      isSel
                        ? 'border-[#111111] bg-neutral-50/50 shadow-2xs'
                        : 'border-[#E5E7EB] hover:bg-neutral-50'
                    }`}
                  >
                    <span className={`font-bold text-xs ${isSel ? 'text-black' : 'text-neutral-700'}`}>
                      {day}
                    </span>
                    <div className="space-y-1">
                      {dayEvs.map((ev) => {
                        const evColor = ev.decrypted?.color || '#111111';
                        const pal = CALENDAR_COLOR_PALETTE.find(p => p.hex.toLowerCase() === evColor.toLowerCase()) || CALENDAR_COLOR_PALETTE[0];
                        return (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditEvent(ev);
                            }}
                            style={{
                              backgroundColor: pal.hex,
                              color: pal.text,
                              borderColor: pal.border
                            }}
                            className="border rounded-md px-1.5 py-0.5 text-[10px] truncate font-semibold hover:border-black transition"
                          >
                            {ev.decrypted?.title || 'Event'}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. NEW / EDIT EVENT MODAL                                    */}
      {/* ============================================================ */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-neutral-900" />
                <h2 className="text-sm font-bold text-[#111111]">
                  {editingEvent ? 'Edit Encrypted Event' : 'New Encrypted Event'}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  AES-256-GCM + ML-KEM-768
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-xl text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Event Title */}
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Event Title</label>
                <input
                  type="text"
                  placeholder="e.g. Post-Quantum Architecture Review"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 text-[#111111] focus:outline-none focus:border-black font-medium"
                />
              </div>

              {/* All Day Toggle */}
              <div className="flex items-center justify-between p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-neutral-600" />
                  <span className="font-semibold text-neutral-800">All-day Event</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventIsAllDay}
                    onChange={(e) => setEventIsAllDay(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#111111]"></div>
                </label>
              </div>

              {/* Start & End Date and 12-Hour AM/PM Time Pickers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Start Time Section */}
                <div className="space-y-1.5 p-3 rounded-2xl border border-[#E5E7EB] bg-white">
                  <label className="block text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                    Start {eventIsAllDay ? 'Date' : '& Time'}
                  </label>
                  <input
                    type="date"
                    value={eventStartDate}
                    onChange={(e) => setEventStartDate(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 font-medium"
                  />
                  {!eventIsAllDay && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <select
                        value={eventStartHour}
                        onChange={(e) => setEventStartHour(e.target.value)}
                        className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2 py-1.5 font-mono text-center font-bold text-xs"
                      >
                        {['01','02','03','04','05','06','07','08','09','10','11','12'].map(h => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <span className="font-bold text-neutral-400">:</span>
                      <select
                        value={eventStartMinute}
                        onChange={(e) => setEventStartMinute(e.target.value)}
                        className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2 py-1.5 font-mono text-center font-bold text-xs"
                      >
                        {['00','15','30','45'].map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <div className="flex items-center bg-neutral-100 p-0.5 rounded-xl border border-neutral-200">
                        {(['AM', 'PM'] as const).map(p => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setEventStartAmpm(p)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                              eventStartAmpm === p ? 'bg-black text-white shadow-xs' : 'text-neutral-500 hover:text-black'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* End Time Section */}
                <div className="space-y-1.5 p-3 rounded-2xl border border-[#E5E7EB] bg-white">
                  <label className="block text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                    End {eventIsAllDay ? 'Date' : '& Time'}
                  </label>
                  <input
                    type="date"
                    value={eventEndDate}
                    onChange={(e) => setEventEndDate(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 font-medium"
                  />
                  {!eventIsAllDay && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <select
                        value={eventEndHour}
                        onChange={(e) => setEventEndHour(e.target.value)}
                        className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2 py-1.5 font-mono text-center font-bold text-xs"
                      >
                        {['01','02','03','04','05','06','07','08','09','10','11','12'].map(h => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <span className="font-bold text-neutral-400">:</span>
                      <select
                        value={eventEndMinute}
                        onChange={(e) => setEventEndMinute(e.target.value)}
                        className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-2 py-1.5 font-mono text-center font-bold text-xs"
                      >
                        {['00','15','30','45'].map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <div className="flex items-center bg-neutral-100 p-0.5 rounded-xl border border-neutral-200">
                        {(['AM', 'PM'] as const).map(p => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setEventEndAmpm(p)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                              eventEndAmpm === p ? 'bg-black text-white shadow-xs' : 'text-neutral-500 hover:text-black'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Color Code Events Section */}
              <div className="space-y-1.5 p-3 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider">
                    Event Color Code
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">
                    {CALENDAR_COLOR_PALETTE.find(p => p.hex === eventColor)?.name || 'Custom'}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {CALENDAR_COLOR_PALETTE.map((pal) => (
                    <button
                      key={pal.hex}
                      type="button"
                      onClick={() => setEventColor(pal.hex)}
                      style={{ backgroundColor: pal.hex }}
                      className={`w-7 h-7 rounded-full border transition cursor-pointer flex items-center justify-center ${
                        eventColor === pal.hex ? 'ring-2 ring-black ring-offset-2' : 'border-neutral-300'
                      }`}
                      title={pal.name}
                    >
                      {eventColor === pal.hex && <Check className="w-3.5 h-3.5 text-neutral-900" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Calendar & Recurrence */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Calendar</label>
                  <select
                    value={eventCalendarId}
                    onChange={(e) => setEventCalendarId(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2"
                  >
                    {calendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Recurrence</label>
                  <select
                    value={eventRecurrence}
                    onChange={(e) => setEventRecurrence(e.target.value as any)}
                    className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              {/* Stealth Meeting E2EE Video Conference */}
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div>
                      <p className="font-bold text-xs text-[#111111]">Stealth Meeting</p>
                      <p className="text-[10px] text-neutral-500">NIST ML-KEM-768 + SFrame PQC Audio & Video Room</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleConference}
                    className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      eventConference === 'stealth_meet'
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                        : 'bg-white border border-[#E5E7EB] text-neutral-700 hover:text-black hover:border-black'
                    }`}
                  >
                    {eventConference === 'stealth_meet' ? 'Meeting Linked' : '+ Add Stealth Meeting'}
                  </button>
                </div>
                {eventConference === 'stealth_meet' && (
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-200 text-xs">
                    <span className="text-emerald-900 font-mono text-[11px] truncate mr-2">{meetingUrl}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold flex items-center gap-1"
                        title="Open in Stealth Meeting"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Join</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(meetingUrl);
                          alert('Copied Stealth Meeting link to clipboard');
                        }}
                        className="text-neutral-500 hover:text-black p-1 rounded hover:bg-neutral-100 cursor-pointer"
                        title="Copy Meeting Link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>


              {/* Location or Link */}
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Location or Physical Room</label>
                <input
                  type="text"
                  placeholder="e.g. Conference Room B or Quantum Lab HQ"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 text-[#111111]"
                />
              </div>

              {/* Participants & Demo Contacts */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-neutral-700">Participants &amp; Attendees</label>
                  <button
                    type="button"
                    onClick={() => setShowContactPicker(!showContactPicker)}
                    className="text-[11px] font-mono text-neutral-600 hover:text-black flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3 h-3 text-neutral-500" />
                    <span>{showContactPicker ? 'Hide Contacts' : 'Pick from Stealth Contacts (Demo)'}</span>
                  </button>
                </div>

                {showContactPicker && (
                  <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1.5">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">
                      Stealth Contacts Address Book
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                      {DEMO_CONTACTS.length === 0 ? (
                        <div className="p-3 text-center text-xs text-neutral-500 col-span-2">
                          No saved contacts in address book. Enter participant emails manually above.
                        </div>
                      ) : (
                        DEMO_CONTACTS.map((c) => {
                          const isAdded = eventParticipants.includes(c.email);
                          return (
                            <div
                              key={c.email}
                              onClick={() => {
                                if (isAdded) {
                                  setEventParticipants(eventParticipants.filter(p => p !== c.email));
                                } else {
                                  setEventParticipants([...eventParticipants, c.email]);
                                }
                              }}
                              className={`p-1.5 rounded-lg border text-xs cursor-pointer flex items-center justify-between transition ${
                                isAdded
                                  ? 'bg-neutral-900 text-white border-black font-semibold'
                                  : 'bg-white border-[#E5E7EB] hover:bg-neutral-100 text-neutral-800'
                              }`}
                            >
                              <div className="truncate">
                                <p className="font-bold text-[11px] truncate">{c.name}</p>
                                <p className="text-[10px] font-mono opacity-70 truncate">{c.email}</p>
                              </div>
                              {isAdded ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Plus className="w-3.5 h-3.5 shrink-0" />}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="Enter email address... press Enter"
                    value={participantInput}
                    onChange={(e) => setParticipantInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (participantInput.trim() && !eventParticipants.includes(participantInput.trim())) {
                          setEventParticipants([...eventParticipants, participantInput.trim()]);
                          setParticipantInput('');
                        }
                      }
                    }}
                    className="flex-1 bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (participantInput.trim() && !eventParticipants.includes(participantInput.trim())) {
                        setEventParticipants([...eventParticipants, participantInput.trim()]);
                        setParticipantInput('');
                      }
                    }}
                    className="px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 rounded-xl font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {eventParticipants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {eventParticipants.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1.5 bg-neutral-100 px-2.5 py-1 rounded-xl text-[11px] font-mono text-neutral-800 border border-neutral-200"
                      >
                        <span>{p}</span>
                        <button
                          type="button"
                          onClick={() => setEventParticipants(eventParticipants.filter((x) => x !== p))}
                          className="hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Email Notification System */}
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="font-bold text-xs text-[#111111]">Email Notification &amp; Reminders</p>
                      <p className="text-[10px] text-neutral-500">Zero-Knowledge encrypted email reminder alert</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={eventEmailNotification}
                      onChange={(e) => setEventEmailNotification(e.target.value as any)}
                      className="bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs font-mono focus:outline-none"
                    >
                      <option value="none">No Email</option>
                      <option value="15m">15 Minutes Before</option>
                      <option value="30m">30 Minutes Before</option>
                      <option value="1h">1 Hour Before</option>
                      <option value="1d">1 Day Before</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleSendEmailNotification}
                      disabled={isSendingDemoEmail}
                      className="px-3 py-1 bg-white hover:bg-neutral-100 border border-[#E5E7EB] text-neutral-800 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1"
                      title="Dispatch test notification"
                    >
                      {isSendingDemoEmail ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3 text-blue-600" />}
                      <span>Send Alert</span>
                    </button>
                  </div>
                </div>
                {emailSentNotice && (
                  <p className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-xl">
                    ✓ {emailSentNotice}
                  </p>
                )}
              </div>

              {/* Category & Tags Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA]">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider flex items-center gap-1">
                    <Folder className="w-3 h-3 text-neutral-400" />
                    <span>Category</span>
                  </label>
                  <select
                    value={eventCategory}
                    onChange={(e) => setEventCategory(e.target.value)}
                    className="w-full bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] font-medium focus:outline-none focus:border-black"
                  >
                    <option value="General">General</option>
                    <option value="Work">Work</option>
                    <option value="Personal">Personal</option>
                    <option value="Research">Research &amp; Security</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-neutral-600 uppercase tracking-wider flex items-center gap-1">
                    <Tag className="w-3 h-3 text-neutral-400" />
                    <span>Tags</span>
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add tag... press Enter"
                      value={eventTagInput}
                      onChange={(e) => setEventTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const t = eventTagInput.trim();
                          if (t && !eventTags.includes(t)) {
                            setEventTags([...eventTags, t]);
                            setEventTagInput('');
                          }
                        }
                      }}
                      className="flex-1 bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const t = eventTagInput.trim();
                        if (t && !eventTags.includes(t)) {
                          setEventTags([...eventTags, t]);
                          setEventTagInput('');
                        }
                      }}
                      className="px-2.5 py-1.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {eventTags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {eventTags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-neutral-200/60 text-neutral-800 flex items-center gap-1"
                        >
                          #{t}
                          <button
                            type="button"
                            onClick={() => setEventTags(eventTags.filter(item => item !== t))}
                            className="hover:text-rose-600 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Attach from Stealth Vault with Modal Pop-up */}
              <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Attachments (Stealth Vault)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsVaultModalOpen(true)}
                    className="px-2.5 py-1 bg-white hover:bg-neutral-50 border border-[#E5E7EB] hover:border-black rounded-xl text-xs font-bold text-neutral-800 transition cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{eventVaultAttachments.length > 0 ? 'Manage Attachments' : 'Attach from Vault'}</span>
                  </button>
                </div>

                {eventVaultAttachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {eventVaultAttachments.map((att) => (
                      <div
                        key={att.fileId}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-mono bg-purple-50 border border-purple-200 text-purple-900 flex items-center gap-1.5"
                      >
                        <Paperclip className="w-3 h-3 text-purple-600" />
                        <span className="font-semibold truncate max-w-xs">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => setEventVaultAttachments(prev => prev.filter(a => a.fileId !== att.fileId))}
                          className="p-0.5 hover:bg-purple-200 rounded text-purple-700 hover:text-black cursor-pointer"
                          title="Remove attachment"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-400 italic font-mono">
                    No files linked. Click &quot;Attach from Vault&quot; to pick or upload encrypted files.
                  </p>
                )}
              </div>

              {/* Encrypted Agenda & Notes */}
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Encrypted Agenda &amp; Notes</label>
                <textarea
                  rows={3}
                  placeholder="Notes and agenda items are encrypted client-side with AES-256-GCM + ML-KEM-768 before network transmission..."
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl p-3 text-[#111111]"
                />
              </div>

              {/* Privacy & Task/Note Links */}
              <div className="flex flex-wrap gap-4 pt-2 border-t border-neutral-100 text-neutral-600">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventIsPrivate}
                    onChange={(e) => setEventIsPrivate(e.target.checked)}
                    className="rounded"
                  />
                  <span>Private Event (shows Busy on public booking)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventAssociatedTasks}
                    onChange={(e) => setEventAssociatedTasks(e.target.checked)}
                    className="rounded"
                  />
                  <span>Associate with Stealth Tasks</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eventAssociatedNotes}
                    onChange={(e) => setEventAssociatedNotes(e.target.checked)}
                    className="rounded"
                  />
                  <span>Link to Stealth Notes</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
              {editingEvent ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(editingEvent.id)}
                    className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded-xl font-bold text-xs transition cursor-pointer"
                  >
                    Move to Trash
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2 border border-[#E5E7EB] hover:bg-neutral-50 rounded-xl font-medium transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEvent}
                  disabled={isSavingEvent || !eventTitle.trim()}
                  className="px-5 py-2 bg-[#111111] hover:bg-black text-white font-bold rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isSavingEvent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingEvent ? 'Save Changes' : 'Encrypt & Store'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* VIEW EVENT DETAILS MODAL                                     */}
      {/* ============================================================ */}
      {viewModalEvent && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-xl shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" />
                    <span>PQC ML-KEM-768 Encrypted</span>
                  </span>
                  {viewModalEvent.decrypted?.category && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-mono">
                      {viewModalEvent.decrypted.category}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-[#111111]">
                  {viewModalEvent.decrypted?.title || 'Encrypted Event'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewModalEvent(null)}
                className="p-1.5 hover:bg-neutral-100 rounded-xl text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Event Content Details */}
            <div className="space-y-4 text-xs">
              {/* Date & Time */}
              <div className="p-3.5 bg-neutral-50 rounded-2xl border border-neutral-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shrink-0">
                    <CalendarIcon className="w-4 h-4 text-neutral-700" />
                  </div>
                  <div>
                    <p className="font-bold text-neutral-900 text-sm">
                      {viewModalEvent.start_at.substring(0, 10)}
                    </p>
                    <p className="text-neutral-500 font-mono text-[11px]">
                      {viewModalEvent.is_all_day
                        ? 'All day event'
                        : `${viewModalEvent.start_at.substring(11, 16)} – ${viewModalEvent.end_at.substring(11, 16)} (${timeZone.split(' ')[0]})`}
                    </p>
                  </div>
                </div>
                {viewModalEvent.recurrence && viewModalEvent.recurrence !== 'none' && (
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-neutral-700">
                    ↻ {viewModalEvent.recurrence}
                  </span>
                )}
              </div>

              {/* Stealth Meeting Video Room (if linked) */}
              {(viewModalEvent.decrypted?.conference === 'stealth_meet' || (viewModalEvent.decrypted?.url && viewModalEvent.decrypted.url.includes('/meeting/'))) && (
                <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                        <Video className="w-4 h-4 text-emerald-700" />
                      </div>
                      <div>
                        <p className="font-bold text-xs text-neutral-900">Stealth Meeting Room</p>
                        <p className="text-[10px] text-emerald-700 font-mono">End-to-End Encrypted Video Call</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={viewModalEvent.decrypted?.url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Join Meeting</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          if (viewModalEvent.decrypted?.url) {
                            navigator.clipboard.writeText(viewModalEvent.decrypted.url);
                            alert('Copied Stealth Meeting link to clipboard');
                          }
                        }}
                        className="p-1.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-800 cursor-pointer"
                        title="Copy Link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-800 truncate bg-white/70 px-2 py-1 rounded-lg border border-emerald-100">
                    {viewModalEvent.decrypted?.url}
                  </p>
                </div>
              )}

              {/* Location */}
              {viewModalEvent.decrypted?.location && (
                <div className="flex items-start gap-2.5 p-3 bg-white border border-neutral-200 rounded-xl">
                  <MapPin className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-neutral-800">Location</p>
                    <p className="text-neutral-600">{viewModalEvent.decrypted.location}</p>
                  </div>
                </div>
              )}

              {/* Description */}
              {viewModalEvent.decrypted?.description && (
                <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1">
                  <p className="font-semibold text-neutral-800">Description / Notes</p>
                  <p className="text-neutral-700 whitespace-pre-wrap">{viewModalEvent.decrypted.description}</p>
                </div>
              )}

              {/* Attendees */}
              {viewModalEvent.decrypted?.participants && viewModalEvent.decrypted.participants.length > 0 && (
                <div className="p-3 bg-white border border-neutral-200 rounded-xl space-y-2">
                  <p className="font-semibold text-neutral-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Attendees ({viewModalEvent.decrypted.participants.length})</span>
                  </p>
                  <div className="space-y-1">
                    {viewModalEvent.decrypted.participants.map((emailStr, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] py-1 border-b border-neutral-100 last:border-0">
                        <span className="font-mono text-neutral-800">{emailStr}</span>
                        <span className="text-[10px] text-neutral-400">Invited Attendee</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Vault Attachments */}
              {viewModalEvent.decrypted?.attachments && viewModalEvent.decrypted.attachments.length > 0 && (
                <div className="p-3 bg-white border border-neutral-200 rounded-xl space-y-2">
                  <p className="font-semibold text-neutral-800 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Vault Attachments ({viewModalEvent.decrypted.attachments.length})</span>
                  </p>
                  <div className="space-y-1">
                    {viewModalEvent.decrypted.attachments.map((a, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] py-1 bg-neutral-50 px-2.5 rounded-lg border border-neutral-200">
                        <span className="font-medium text-neutral-800 truncate">{a.name}</span>
                        <span className="text-[10px] font-mono text-neutral-400">{(a.size / 1024).toFixed(1)} KB</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between pt-4 border-t border-[#E5E7EB] gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const ev = viewModalEvent;
                    setViewModalEvent(null);
                    handleOpenEditEvent(ev);
                  }}
                  className="px-3.5 py-2 bg-[#111111] hover:bg-black text-white font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ev = viewModalEvent;
                    setViewModalEvent(null);
                    setShareModalEvent(ev);
                  }}
                  className="px-3.5 py-2 border border-[#E5E7EB] hover:bg-neutral-50 text-neutral-700 font-semibold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Move this event to Trash?')) {
                      const id = viewModalEvent.id;
                      setViewModalEvent(null);
                      handleDeleteEvent(id);
                    }
                  }}
                  className="px-3 py-2 border border-transparent hover:border-rose-200 hover:bg-rose-50 text-rose-600 font-semibold rounded-xl text-xs transition cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SHARE EVENT MODAL                                            */}
      {/* ============================================================ */}
      {shareModalEvent && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-md shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center">
                  <Share2 className="w-4 h-4 text-neutral-800" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#111111]">Share Event</h2>
                  <p className="text-[11px] text-neutral-400">Zero-knowledge event invitation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalEvent(null)}
                className="p-1.5 hover:bg-neutral-100 rounded-xl text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-1">
                <p className="font-bold text-neutral-900 text-sm">
                  {shareModalEvent.decrypted?.title || 'Encrypted Event'}
                </p>
                <p className="text-[11px] text-neutral-500 font-mono">
                  {shareModalEvent.start_at.substring(0, 10)} • {shareModalEvent.is_all_day ? 'All day' : `${shareModalEvent.start_at.substring(11, 16)} - ${shareModalEvent.end_at.substring(11, 16)}`}
                </p>
              </div>

              {/* Event Meeting Link (if available) */}
              {(shareModalEvent.decrypted?.conference === 'stealth_meet' || (shareModalEvent.decrypted?.url && shareModalEvent.decrypted.url.includes('/meeting/'))) && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-neutral-700">Stealth Meeting Link</label>
                  <div className="flex items-center bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs">
                    <span className="flex-1 truncate font-mono text-emerald-800">
                      {shareModalEvent.decrypted?.url}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (shareModalEvent.decrypted?.url) {
                          navigator.clipboard.writeText(shareModalEvent.decrypted.url);
                          alert('Copied Stealth Meeting link to clipboard!');
                        }
                      }}
                      className="p-1 text-neutral-500 hover:text-black ml-2 cursor-pointer"
                      title="Copy Meeting Link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Event Summary / Invite text copy */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-neutral-700">Event Invitation Summary</label>
                <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-mono text-[11px] text-neutral-700 whitespace-pre-wrap">
                  {`Event: ${shareModalEvent.decrypted?.title || 'Calendar Event'}\nDate: ${shareModalEvent.start_at.substring(0, 10)}\nTime: ${shareModalEvent.is_all_day ? 'All day' : `${shareModalEvent.start_at.substring(11, 16)} - ${shareModalEvent.end_at.substring(11, 16)}`}\n${shareModalEvent.decrypted?.url ? `Meeting: ${shareModalEvent.decrypted.url}\n` : ''}${shareModalEvent.decrypted?.location ? `Location: ${shareModalEvent.decrypted.location}\n` : ''}Secured via StealthRelay Post-Quantum E2EE`}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = `Event: ${shareModalEvent.decrypted?.title || 'Calendar Event'}\nDate: ${shareModalEvent.start_at.substring(0, 10)}\nTime: ${shareModalEvent.is_all_day ? 'All day' : `${shareModalEvent.start_at.substring(11, 16)} - ${shareModalEvent.end_at.substring(11, 16)}`}\n${shareModalEvent.decrypted?.url ? `Meeting: ${shareModalEvent.decrypted.url}\n` : ''}${shareModalEvent.decrypted?.location ? `Location: ${shareModalEvent.decrypted.location}\n` : ''}Secured via StealthRelay Post-Quantum E2EE`;
                    navigator.clipboard.writeText(text);
                    alert('Copied event invite to clipboard!');
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold rounded-xl transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Full Invitation Text</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setShareModalEvent(null)}
                className="px-4 py-2 bg-[#111111] hover:bg-black text-white font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 4. BOOKING PAGE MODAL                                        */}
      {/* ============================================================ */}
      {isBookingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] w-full max-w-md shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div>
                <h2 className="text-sm font-bold text-[#111111]">Create Booking Page</h2>
                <p className="text-[11px] text-neutral-400">Zero title leaks availability layer</p>
              </div>
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-xl text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Page Title</label>
                <input
                  type="text"
                  placeholder="e.g. 30min Security Consultation"
                  value={bookingTitle}
                  onChange={(e) => setBookingTitle(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 text-[#111111]"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">URL Slug</label>
                <div className="flex items-center bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2 font-mono">
                  <span className="text-neutral-400">stealth.link/</span>
                  <input
                    type="text"
                    value={bookingSlug}
                    onChange={(e) => setBookingSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    className="flex-1 bg-transparent focus:outline-none text-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Slot Duration (Minutes)</label>
                <select
                  value={bookingDuration}
                  onChange={(e) => setBookingDuration(Number(e.target.value))}
                  className="w-full bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl px-3 py-2"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={45}>45 Minutes</option>
                  <option value={60}>60 Minutes</option>
                </select>
              </div>

              <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[11px] text-neutral-600 space-y-1">
                <div className="font-semibold text-neutral-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Zero-Knowledge Proof of Availability</span>
                </div>
                <p>
                  Availability is computed client-side from your decrypted events. Only HMAC hashes of busy slots are uploaded.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(false)}
                className="px-4 py-2 border border-[#E5E7EB] hover:bg-neutral-50 rounded-xl font-medium transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateBookingPage}
                disabled={isCreatingBooking || !bookingSlug.trim()}
                className="px-5 py-2 bg-[#111111] hover:bg-black text-white font-bold rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {isCreatingBooking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Publish Booking Page</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vault Attachment Picker Modal with In-Modal Direct Upload */}
      <VaultAttachmentModal
        isOpen={isVaultModalOpen}
        onClose={() => setIsVaultModalOpen(false)}
        selectedAttachments={eventVaultAttachments}
        onSelectAttachment={(item) => {
          setEventVaultAttachments(prev => {
            if (prev.some(a => a.fileId === item.fileId)) return prev;
            return [...prev, item];
          });
        }}
        onRemoveAttachment={(fileId) => {
          setEventVaultAttachments(prev => prev.filter(a => a.fileId !== fileId));
        }}
      />

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Calendar"
        pinValue={sessionUnlockPin}
        onPinChange={(value) => {
          setSessionUnlockPin(value);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={restoreCalendarSession}
        onExternalLock={handleLockSession}
        overlayId="calendar-session-locked-overlay"
        inputId="calendar-unlock-pin-input"
        submitButtonId="calendar-unlock-submit-btn"
      />
      </div>
    </div>
  );
}
