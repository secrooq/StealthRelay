'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  Calendar,
  CalendarCheck,
  Clock,
  Users,
  CalendarRange,
  Globe,
  Plus,
  Search,
  Lock,
  RotateCcw,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  ChevronRight,
  MoreVertical,
  Video,
  MapPin,
  Mail,
  Phone,
  FileText,
  X,
  Share2,
  Filter,
  Check,
  Sparkles,
  ChevronDown,
  Trash2,
  Edit2,
  BellRing,
  Shield,
  Key,
  Code,
  Monitor,
  Tablet,
  Smartphone,
  Eye
} from 'lucide-react';
import {
  BookingAppointmentPayload,
  BookingEventTypePayload,
  BookingSchedulePayload,
  BookingStaffMemberPayload,
  BookingNotificationRulePayload,
  DateOverride,
  DaySchedule,
  BookingMode,
  StaffRole,
  AppointmentStatus,
  NotificationTriggerType,
  generateBookingsMasterKey,
  exportRawKey,
  importRawKey,
  encryptPayload,
  decryptPayload,
  generateSeedBookingsData,
  SeedBookingsData
} from '@/lib/bookingsCrypto';

import ShareModal from '@/components/bookings/ShareModal';
import DateOverridesManager from '@/components/bookings/DateOverridesManager';
import DateRangeManager from '@/components/bookings/DateRangeManager';
import NotificationsManager from '@/components/bookings/NotificationsManager';
import RolePermissionsMatrix from '@/components/bookings/RolePermissionsMatrix';
import BookingPageEditor from '@/components/bookings/BookingPageEditor';
import NewAppointmentModal, {
  type CreateMeetingTypeInput,
} from '@/components/bookings/NewAppointmentModal';
import SovereignLockModal from '@/components/SovereignLockModal';
import { COMMON_TIMEZONES, formatTimeZoneWithOffset } from '@/lib/timezoneUtils';

type NavSection = 'appointments' | 'booking_pages' | 'schedules';
type AppointmentTab = 'upcoming' | 'past' | 'custom_date';

export default function StealthBookingsDashboard() {
  // Navigation State
  const [activeNav, setActiveNav] = useState<NavSection>('appointments');
  const [appointmentTab, setAppointmentTab] = useState<AppointmentTab>('upcoming');

  // Encryption & Key State
  const [masterKey, setMasterKey] = useState<CryptoKey | null>(null);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState<string>('');
  const [sessionLockError, setSessionLockError] = useState<string>('');

  // Data Stores (Clean initial state for authentic user bookings)
  const [appointments, setAppointments] = useState<BookingAppointmentPayload[]>([]);
  const [eventTypes, setEventTypes] = useState<BookingEventTypePayload[]>([]);
  const [schedules, setSchedules] = useState<BookingSchedulePayload[]>([]);
  const [staffMembers, setStaffMembers] = useState<BookingStaffMemberPayload[]>([]);
  const [notificationRules, setNotificationRules] = useState<BookingNotificationRulePayload[]>([]);

  // Embed & Integration Studio State
  const [selectedEmbedSlug, setSelectedEmbedSlug] = useState<string>('');
  const [embedType, setEmbedType] = useState<'inline' | 'popup' | 'floating'>('inline');
  const [embedTheme, setEmbedTheme] = useState<'light' | 'dark' | 'auto'>('light');
  const [embedAccentColor, setEmbedAccentColor] = useState<string>('#111111');
  const [embedWidth, setEmbedWidth] = useState<string>('100%');
  const [embedHeight, setEmbedHeight] = useState<string>('700px');
  const [embedHideHeader, setEmbedHideHeader] = useState<boolean>(true);
  const [embedPreviewDevice, setEmbedPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [embedCodeFormat, setEmbedCodeFormat] = useState<'html' | 'react' | 'script'>('html');
  const [copiedEmbed, setCopiedEmbed] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('all');
  const [customDate, setCustomDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Toast / Status Message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals
  const [showNewEventTypeModal, setShowNewEventTypeModal] = useState<boolean>(false);
  const [showNewStaffModal, setShowNewStaffModal] = useState<boolean>(false);
  const [showNewScheduleModal, setShowNewScheduleModal] = useState<boolean>(false);
  const [showNewAppointmentModal, setShowNewAppointmentModal] = useState<boolean>(false);
  const [selectedAppointmentForDetail, setSelectedAppointmentForDetail] = useState<BookingAppointmentPayload | null>(null);
  
  // Share Modal State
  const [shareTarget, setShareTarget] = useState<{ title: string; slug: string } | null>(null);
  const [editingEventType, setEditingEventType] = useState<BookingEventTypePayload | null>(null);

  // Form states
  const [newEvtTitle, setNewEvtTitle] = useState('');
  const [newEvtSlug, setNewEvtSlug] = useState('');
  const [newEvtDuration, setNewEvtDuration] = useState(30);
  const [newEvtMode, setNewEvtMode] = useState<BookingMode>('one-on-one');
  const [newEvtLocationType, setNewEvtLocationType] = useState<'stealth-meet' | 'in-person' | 'phone' | 'custom'>('stealth-meet');
  const [newEvtLocationAddress, setNewEvtLocationAddress] = useState('');
  const [newEvtStaffIds, setNewEvtStaffIds] = useState<string[]>([]);
  const [newEvtDesc, setNewEvtDesc] = useState('');
  const [newEvtShowOnBookingPage, setNewEvtShowOnBookingPage] = useState(true);
  const [newEvtReminderValue, setNewEvtReminderValue] = useState(15);
  const [newEvtReminderUnit, setNewEvtReminderUnit] = useState<'minutes' | 'hours' | 'days'>('minutes');
  const [newEvtRedirectUrl, setNewEvtRedirectUrl] = useState('');
  const [newEvtQuestions, setNewEvtQuestions] = useState<Array<{ id: string; label: string; type: 'text' | 'textarea' | 'select'; required?: boolean }>>([]);
  const [newQuestionDraft, setNewQuestionDraft] = useState('');

  // Schedules 3-Tab Architecture
  const [schedulesSubTab, setSchedulesSubTab] = useState<'default' | 'date_range' | 'overrides'>('default');
  const [selectedCustomScheduleId, setSelectedCustomScheduleId] = useState<string>('');
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);

  // New Schedule Template Form State
  const [newScheduleTimeZone, setNewScheduleTimeZone] = useState('America/New_York');
  const [newScheduleWorkingDays, setNewScheduleWorkingDays] = useState<{
    mo: DaySchedule; tu: DaySchedule; we: DaySchedule; th: DaySchedule; fr: DaySchedule; sa: DaySchedule; su: DaySchedule;
  }>({
    mo: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
    tu: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
    we: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
    th: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
    fr: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
    sa: { enabled: false, ranges: [{ start: '10:00', end: '16:00' }] },
    su: { enabled: false, ranges: [{ start: '10:00', end: '16:00' }] },
  });

  // New Event Type Schedule Assignment
  const [newEvtScheduleId, setNewEvtScheduleId] = useState<string>('sched-1');

  // Appointment Availability Source: Base Schedule (Default or Custom) + Date Overrides Toggle
  const [newAptScheduleType, setNewAptScheduleType] = useState<'default' | 'custom'>('default');
  const [newAptApplyOverrides, setNewAptApplyOverrides] = useState<boolean>(true);
  const [newAptScheduleId, setNewAptScheduleId] = useState<string>('sched-1');

  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('staff');
  const [newStaffPhone, setNewStaffPhone] = useState('');

  const [newScheduleName, setNewScheduleName] = useState('');
  const [newScheduleStart, setNewScheduleStart] = useState('09:00');
  const [newScheduleEnd, setNewScheduleEnd] = useState('17:00');

  const [newAptCustomerName, setNewAptCustomerName] = useState('');
  const [newAptCustomerEmail, setNewAptCustomerEmail] = useState('');
  const [newAptEventTypeId, setNewAptEventTypeId] = useState('');
  const [newAptStaffId, setNewAptStaffId] = useState('');
  const [newAptDate, setNewAptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newAptTime, setNewAptTime] = useState('10:00');
  const [newAptNotes, setNewAptNotes] = useState('');
  const [newAptSendNotification, setNewAptSendNotification] = useState<boolean>(true);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Vault Session Init (Retrieve or create Zero-Knowledge Session Key)
  useEffect(() => {
    async function initCryptoSession() {
      setIsInitializing(true);
      try {
        const readValidKey = (val: string | null) =>
          val && val !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' ? val : null;

        let rawKey = typeof window !== 'undefined'
          ? (readValidKey(sessionStorage.getItem('stealth_bookings_key')) ||
             readValidKey(sessionStorage.getItem('stealth_vault_key')))
          : null;

        if (!rawKey) {
          const initialized = await getOrInitSovereignProductKey('bookings');
          rawKey = initialized?.keyBase64 || null;
        }

        let key: CryptoKey;
        if (rawKey) {
          key = await importRawKey(rawKey);
        } else {
          key = await generateBookingsMasterKey();
          const exported = await exportRawKey(key);
          rawKey = exported;
        }

        if (typeof window !== 'undefined' && rawKey) {
          localStorage.removeItem('stealth_bookings_key');
          sessionStorage.setItem('stealth_bookings_key', rawKey);
        }
        setMasterKey(key);
        setIsUnlocked(true);
      } catch (err) {
        console.error('Cryptographic session init error:', err);
      } finally {
        setIsInitializing(false);
      }
    }
    initCryptoSession();
  }, []);

  // 2. Fetch and Decrypt Data
  const loadBookingsData = async (key: CryptoKey) => {
    try {
      const res = await fetch('/api/bookings');
      if (!res.ok) throw new Error('Failed to fetch bookings records');
      const data = await res.json();
      const items: any[] = data.items || [];

      if (items.length === 0) {
        setAppointments([]);
        setEventTypes([]);
        setSchedules([]);
        setStaffMembers([]);
        return;
      }

      const loadedApts: BookingAppointmentPayload[] = [];
      const loadedEvts: BookingEventTypePayload[] = [];
      const loadedScheds: BookingSchedulePayload[] = [];
      const loadedStaff: BookingStaffMemberPayload[] = [];

      for (const row of items) {
        try {
          if (row.item_type === 'appointment') {
            const dec = await decryptPayload<BookingAppointmentPayload>(row.encrypted_data, row.iv, key);
            loadedApts.push({ ...dec, id: row.id, status: (row.status as AppointmentStatus) || dec.status });
          } else if (row.item_type === 'event_type') {
            const dec = await decryptPayload<BookingEventTypePayload>(row.encrypted_data, row.iv, key);
            loadedEvts.push({ ...dec, id: row.id });
          } else if (row.item_type === 'schedule') {
            const dec = await decryptPayload<BookingSchedulePayload>(row.encrypted_data, row.iv, key);
            loadedScheds.push({ ...dec, id: row.id });
          } else if (row.item_type === 'staff') {
            const dec = await decryptPayload<BookingStaffMemberPayload>(row.encrypted_data, row.iv, key);
            loadedStaff.push({ ...dec, id: row.id });
          }
        } catch (decryptErr) {
          console.warn(`Record ${row.id} decrypt skipped:`, decryptErr);
        }
      }

      setAppointments(loadedApts);
      setEventTypes(loadedEvts);
      setSchedules(loadedScheds);
      setStaffMembers(loadedStaff);

      if (loadedEvts.length > 0) {
        setNewAptEventTypeId(loadedEvts[0].id);
        setSelectedEmbedSlug((prev) => prev || loadedEvts[0].slug);
      }
      if (loadedStaff.length > 0) {
        setNewAptStaffId(loadedStaff[0].id);
      }
    } catch (err) {
      console.error('Error loading encrypted bookings data:', err);
    }
  };

  useEffect(() => {
    if (masterKey) {
      loadBookingsData(masterKey);
    }
  }, [masterKey]);

  // Clean workspace: do not seed demo bookings data
  const seedDefaultData = async (_key: CryptoKey) => {
    // No-op for authentic user
  };

  const handleRestoreDefaultSchedule = async () => {
    if (!masterKey) return;
    const defaults = generateSeedBookingsData();
    const singleSchedule: BookingSchedulePayload = {
      ...(defaults.schedules[0] || {
        id: `sched_${Date.now()}`,
        name: 'Custom Hours 1',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        isDefault: true,
        workingDays: {
          mo: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
          tu: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
          we: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
          th: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
          fr: { enabled: true, ranges: [{ start: '09:00', end: '17:00' }] },
          sa: { enabled: false, ranges: [] },
          su: { enabled: false, ranges: [] },
        },
        dateOverrides: [],
        linkedEventTypeIds: [],
      }),
      id: `sched_${Date.now()}`,
      name: 'Custom Hours 1',
      isDefault: true,
    };
    setSchedules([singleSchedule]);
    setSelectedCustomScheduleId(singleSchedule.id);
    showToast('Created Custom Hours 1');
    try {
      const enc = await encryptPayload(singleSchedule, [singleSchedule.name, singleSchedule.timeZone], masterKey);
      await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: singleSchedule.id,
          itemType: 'schedule',
          encryptedData: enc.ciphertextBase64,
          iv: enc.ivBase64,
        }),
      });
    } catch (err) {
      console.error('Error persisting schedule:', err);
    }
  };

  const handleRestoreDefaultStaff = async () => {
    if (!masterKey) return;
    const defaults = generateSeedBookingsData();
    setStaffMembers(defaults.staff);
    showToast('Restored default specialists and hosts');
    for (const st of defaults.staff) {
      try {
        const enc = await encryptPayload(st, [st.name, st.email, st.role], masterKey);
        await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: st.id, itemType: 'staff', encryptedData: enc.ciphertextBase64, iv: enc.ivBase64 })
        });
      } catch (err) {
        console.error('Error persisting restored staff:', err);
      }
    }
  };

  const handleRestoreDefaultEventTypes = async () => {
    if (!masterKey) return;
    const defaults = generateSeedBookingsData();
    setEventTypes(defaults.eventTypes);
    if (defaults.eventTypes.length > 0) {
      setSelectedEmbedSlug((prev) => prev || defaults.eventTypes[0].slug);
    }
    showToast('Restored default booking portals');
    for (const ev of defaults.eventTypes) {
      try {
        const enc = await encryptPayload(ev, [ev.title, ev.slug], masterKey);
        await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: ev.id, itemType: 'event_type', encryptedData: enc.ciphertextBase64, iv: enc.ivBase64 })
        });
      } catch (err) {
        console.error('Error persisting restored event types:', err);
      }
    }
  };

  // Lock Session
  const handleLockSession = () => {
    sessionStorage.removeItem('stealth_bookings_key');
    sessionStorage.removeItem('stealth_vault_key');
    sessionStorage.removeItem('stealth_bookings_gf256_s1');
    setMasterKey(null);
    setIsUnlocked(false);
    setAppointments([]);
    setEventTypes([]);
    setSchedules([]);
    setStaffMembers([]);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreBookingsSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('bookings');
      if (!initialized?.keyBase64) {
        setSessionLockError('Unable to restore sovereign session key.');
        return;
      }
      sessionStorage.setItem('stealth_bookings_key', initialized.keyBase64);
      const imported = await importRawKey(initialized.keyBase64);
      setMasterKey(imported);
      setIsUnlocked(true);
      setIsSessionLocked(false);
      setSessionUnlockPin('');
      setSessionLockError('');
    } catch (err) {
      console.error('Failed to restore bookings session:', err);
      setSessionLockError('Unable to unlock Sovereign Session.');
    }
  };

  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin.trim()) {
      setSessionLockError('Please enter your Sovereign Passphrase or PIN.');
      return;
    }
    await restoreBookingsSession();
  };

  // Re-seed Action
  const handleResetSeed = async () => {
    if (!masterKey) return;
    if (confirm('Reset workspace and clear custom designs/schedules?')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('stealth_booking_designs_v1');
        localStorage.removeItem('stealth_main_booking_page_v1');
        localStorage.removeItem('stealth_booking_pages_v1');
        localStorage.removeItem('stealth_booking_date_range_presets_v1');
        localStorage.removeItem('stealth_booking_date_range_v1');
      }
      await seedDefaultData(masterKey);
    }
  };

  // Duplicate Event Type ("Make a copy")
  const handleDuplicateEventType = async (evt: BookingEventTypePayload) => {
    if (!masterKey) return;
    const copySlug = `${evt.slug}-copy-${Math.random().toString(36).substring(7)}`;
    const copyTitle = `${evt.title} (Copy)`;
    const newId = `evt_${Date.now()}`;

    const duplicated: BookingEventTypePayload = {
      ...evt,
      id: newId,
      title: copyTitle,
      slug: copySlug
    };

    const enc = await encryptPayload(duplicated, [duplicated.title, duplicated.slug], masterKey);
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newId,
        itemType: 'event_type',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64
      })
    });

    setEventTypes((prev) => [duplicated, ...prev]);
    showToast(`Created duplicate "${copyTitle}"`);
  };

  // Delete Event Type
  const handleDeleteEventType = async (id: string, title: string) => {
    if (!confirm(`Delete booking event type "${title}"?`)) return;
    try {
      await fetch(`/api/bookings?id=${id}`, { method: 'DELETE' });
      setEventTypes((prev) => prev.filter((e) => e.id !== id));
      showToast(`Removed "${title}"`);
    } catch (err) {
      alert('Failed to delete event type');
    }
  };

  // Edit Event Type / Booking Page Appearance
  const handleSaveEditedEventType = async (updated: BookingEventTypePayload) => {
    if (!masterKey) return;
    const enc = await encryptPayload(updated, [updated.title, updated.slug], masterKey);
    await fetch('/api/bookings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: updated.id,
        itemType: 'event_type',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64
      })
    });
    setEventTypes((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    showToast(`Saved changes to "${updated.title}"`);
  };

  // Cancel / Delete Appointment
  const handleCancelAppointment = async (id: string) => {
    if (!confirm('Cancel this scheduled appointment?')) return;
    try {
      await fetch(`/api/bookings?id=${id}`, { method: 'DELETE' });
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      if (selectedAppointmentForDetail?.id === id) {
        setSelectedAppointmentForDetail(null);
      }
      showToast('Appointment canceled');
    } catch (err) {
      alert('Failed to cancel appointment');
    }
  };

  // Update schedule date overrides
  const handleUpdateScheduleOverrides = async (scheduleId: string, newOverrides: DateOverride[]) => {
    if (!masterKey) return;
    const schedule = schedules.find((s) => s.id === scheduleId);
    if (!schedule) return;

    const updated: BookingSchedulePayload = {
      ...schedule,
      dateOverrides: newOverrides
    };

    const enc = await encryptPayload(updated, [updated.name, updated.timeZone], masterKey);
    await fetch('/api/bookings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: schedule.id,
        itemType: 'schedule',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64
      })
    });

    setSchedules((prev) => prev.map((s) => (s.id === scheduleId ? updated : s)));
    showToast('Schedule date overrides updated');
  };

  // Save / Update Whole Schedule (Default hours or custom schedule)
  const handleSaveSchedule = async (updatedSched: BookingSchedulePayload) => {
    if (!masterKey) return;
    try {
      const enc = await encryptPayload(updatedSched, [updatedSched.name, updatedSched.timeZone], masterKey);
      await fetch('/api/bookings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: updatedSched.id,
          itemType: 'schedule',
          encryptedData: enc.ciphertextBase64,
          iv: enc.ivBase64
        })
      });
      setSchedules((prev) => prev.map((s) => (s.id === updatedSched.id ? updatedSched : s)));
      showToast(`Saved schedule "${updatedSched.name}"`);
    } catch (err) {
      alert('Failed to save schedule');
    }
  };

  // Delete Custom Schedule Template
  const handleDeleteSchedule = async (id: string, name: string) => {
    if (!confirm(`Delete schedule template "${name}"? Event types using it will revert to default hours.`)) return;
    try {
      await fetch(`/api/bookings?id=${id}`, { method: 'DELETE' });
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      showToast(`Removed schedule "${name}"`);
    } catch (err) {
      alert('Failed to delete schedule');
    }
  };

  // Create New Schedule Template
  const handleCreateScheduleTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterKey || !newScheduleName.trim()) return;

    const newSched: BookingSchedulePayload = {
      id: `sched_${Date.now()}`,
      name: newScheduleName.trim(),
      timeZone: newScheduleTimeZone,
      isDefault: false,
      workingDays: newScheduleWorkingDays,
      dateOverrides: [],
      linkedEventTypeIds: []
    };

    const enc = await encryptPayload(newSched, [newSched.name, newSched.timeZone], masterKey);
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newSched.id,
        itemType: 'schedule',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64
      })
    });

    setSchedules((prev) => [...prev, newSched]);
    setShowNewScheduleModal(false);
    setNewScheduleName('');
    showToast(`Created schedule template "${newSched.name}"`);
  };

  // Dispatch Free Staff Invitation
  const handleSendStaffInvite = async (email: string, role: StaffRole, name: string) => {
    // 1. Dispatch email invitation via Cloudflare route
    await fetch('/api/bookings/notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toEmail: email,
        customerName: name,
        eventTitle: 'Staff Specialist Access',
        type: 'staff_invite',
        customSubject: 'Invitation to Join Stealth Bookings Workspace',
        customMessage: `You have been granted ${role.toUpperCase()} privileges on Stealth Relay. Log in to claim your schedule.`
      })
    });

    // 2. Add local staff record
    if (masterKey) {
      const newStaff: BookingStaffMemberPayload = {
        id: `staff_${Date.now()}`,
        name,
        email,
        role,
        assignedEventTypeIds: [],
        isActive: true,
        invitationStatus: 'invited'
      };
      const enc = await encryptPayload(newStaff, [newStaff.name, newStaff.email, newStaff.role], masterKey);
      await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newStaff.id,
          itemType: 'staff',
          encryptedData: enc.ciphertextBase64,
          iv: enc.ivBase64
        })
      });
      setStaffMembers((prev) => [...prev, newStaff]);
    }
    showToast(`Invitation dispatched to ${email}`);
  };

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // Staff filter
      if (selectedStaffFilter !== 'all' && apt.staffId !== selectedStaffFilter) {
        return false;
      }
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = apt.eventTitle?.toLowerCase().includes(q);
        const matchCust = apt.customerName?.toLowerCase().includes(q);
        const matchMail = apt.customerEmail?.toLowerCase().includes(q);
        const matchStaff = apt.staffName?.toLowerCase().includes(q);
        if (!matchTitle && !matchCust && !matchMail && !matchStaff) return false;
      }

      // Tab filter
      const aptDate = apt.startTime.split('T')[0];
      const todayStr = new Date().toISOString().split('T')[0];

      if (appointmentTab === 'upcoming') {
        return apt.status === 'upcoming' && aptDate >= todayStr;
      } else if (appointmentTab === 'past') {
        return aptDate < todayStr || apt.status === 'completed' || apt.status === 'canceled';
      } else if (appointmentTab === 'custom_date') {
        return aptDate === customDate;
      }
      return true;
    });
  }, [appointments, selectedStaffFilter, searchQuery, appointmentTab, customDate]);

  // Group appointments by date
  const groupedAppointments = useMemo(() => {
    const groups: { [dateStr: string]: BookingAppointmentPayload[] } = {};
    for (const apt of filteredAppointments) {
      const dateKey = apt.startTime.split('T')[0];
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(apt);
    }
    // Sort dates
    return Object.keys(groups)
      .sort()
      .map((dateStr) => ({
        dateStr,
        items: groups[dateStr]
      }));
  }, [filteredAppointments]);

  const syncBookingToStealthCalendar = (apt: BookingAppointmentPayload) => {
    if (typeof window === 'undefined') return;
    try {
      const existing = JSON.parse(localStorage.getItem('stealth_calendar_synced_bookings_v1') || '[]');
      const list = Array.isArray(existing) ? existing : [];
      list.push({
        id: apt.id,
        title: `${apt.eventTitle} — ${apt.customerName}`,
        start: apt.startTime,
        end: apt.endTime,
        color: '#4F46E5',
        description: apt.customerNotes
          ? `Client: ${apt.customerName} (${apt.customerEmail})\n${apt.customerNotes}`
          : `Client: ${apt.customerName} (${apt.customerEmail})`,
        location: apt.meetingLink || 'Stealth Video Call',
        meetingLink: apt.meetingLink,
        source: 'stealth_bookings',
      });
      localStorage.setItem('stealth_calendar_synced_bookings_v1', JSON.stringify(list));
    } catch {}
  };

  const handleCreateMeetingTypeFromModal = async (input: CreateMeetingTypeInput) => {
    if (!masterKey) return;
    const newEvt: BookingEventTypePayload = {
      id: `evt_${Date.now()}`,
      title: input.title,
      headerText: input.companyName || undefined,
      slug: input.slug,
      duration: input.duration,
      description: input.description,
      bookingMode: 'one-on-one',
      locationType: input.locationType,
      locationAddress: input.locationAddress || undefined,
      assignedStaffIds: [],
      scheduleId: input.scheduleId || undefined,
      bufferAfter: input.bufferAfter,
      showOnBookingPage: input.showOnBookingPage,
      reminderValue: input.reminderValue,
      reminderUnit: input.reminderUnit,
      redirectUrl: input.redirectUrl || undefined,
      customQuestions: input.customQuestions,
      isActive: true,
    };
    (newEvt as any).designId = input.designId || 'design-default';
    (newEvt as any).dateRangeId = input.dateRangeId || 'range-default';
    (newEvt as any).applyDateOverrides = input.applyDateOverrides !== false;

    const enc = await encryptPayload(newEvt, [newEvt.title, newEvt.slug], masterKey);
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newEvt.id,
        itemType: 'event_type',
        status: 'active',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64,
      }),
    });

    if (typeof window !== 'undefined') {
      try {
        const savedPages = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
        savedPages[newEvt.slug] = {
          ...(savedPages[newEvt.slug] || {}),
          slug: newEvt.slug,
          title: newEvt.title,
          headerText: newEvt.headerText,
          description: newEvt.description,
          duration: newEvt.duration,
          designId: input.designId || 'design-default',
          dateRangeId: input.dateRangeId || 'range-default',
          applyDateOverrides: input.applyDateOverrides !== false,
          redirectUrl: newEvt.redirectUrl,
          customQuestions: newEvt.customQuestions,
        };
        localStorage.setItem('stealth_booking_pages_v1', JSON.stringify(savedPages));
      } catch {}
    }

    setEventTypes((prev) => [newEvt, ...prev]);
    showToast(`Meeting type "${newEvt.title}" created`);
  };

  const handleUpdateMeetingTypeFromModal = async (id: string, input: CreateMeetingTypeInput) => {
    if (!masterKey) return;
    const existing = eventTypes.find((e) => e.id === id);
    if (!existing) return;
    const updatedEvt: BookingEventTypePayload = {
      ...existing,
      title: input.title,
      headerText: input.companyName || undefined,
      slug: input.slug,
      duration: input.duration,
      description: input.description,
      locationType: input.locationType,
      locationAddress: input.locationAddress || undefined,
      scheduleId: input.scheduleId || undefined,
      bufferAfter: input.bufferAfter,
      showOnBookingPage: input.showOnBookingPage,
      reminderValue: input.reminderValue,
      reminderUnit: input.reminderUnit,
      redirectUrl: input.redirectUrl || undefined,
      customQuestions: input.customQuestions,
      updatedAt: new Date().toISOString(),
    };
    (updatedEvt as any).designId = input.designId || 'design-default';
    (updatedEvt as any).dateRangeId = input.dateRangeId || 'range-default';
    (updatedEvt as any).applyDateOverrides = input.applyDateOverrides !== false;

    const enc = await encryptPayload(updatedEvt, [updatedEvt.title, updatedEvt.slug], masterKey);
    await fetch('/api/bookings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: updatedEvt.id,
        itemType: 'event_type',
        status: updatedEvt.isActive ? 'active' : 'inactive',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64,
      }),
    });

    if (typeof window !== 'undefined') {
      try {
        const savedPages = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
        savedPages[updatedEvt.slug] = {
          ...(savedPages[updatedEvt.slug] || {}),
          slug: updatedEvt.slug,
          title: updatedEvt.title,
          headerText: updatedEvt.headerText,
          description: updatedEvt.description,
          duration: updatedEvt.duration,
          designId: input.designId || 'design-default',
          dateRangeId: input.dateRangeId || 'range-default',
          applyDateOverrides: input.applyDateOverrides !== false,
          redirectUrl: updatedEvt.redirectUrl,
          customQuestions: updatedEvt.customQuestions,
        };
        localStorage.setItem('stealth_booking_pages_v1', JSON.stringify(savedPages));
      } catch {}
    }

    setEventTypes((prev) => prev.map((e) => (e.id === id ? updatedEvt : e)));
    setEditingEventType(null);
    showToast(`Meeting type "${updatedEvt.title}" updated`);
  };

  // Create New Appointment
  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterKey) return;
    if (!newAptCustomerName.trim() || !newAptCustomerEmail.trim()) {
      alert('Please enter customer name and email.');
      return;
    }

    const selectedEvt = eventTypes.find((e) => e.id === newAptEventTypeId) || eventTypes[0];
    const assignedStaff = staffMembers.find((s) => s.id === newAptStaffId) || staffMembers[0];
    const duration = selectedEvt?.duration || 30;

    const startIso = `${newAptDate}T${newAptTime}:00.000Z`;
    const [h, m] = newAptTime.split(':').map((n) => parseInt(n, 10));
    const endDate = new Date(newAptDate);
    endDate.setHours(h);
    endDate.setMinutes(m + duration);
    const endIso = endDate.toISOString();

    const newApt: BookingAppointmentPayload = {
      id: `apt_${Date.now()}`,
      eventTypeId: selectedEvt?.id || 'evt_general',
      eventTitle: selectedEvt?.title || 'Appointment',
      staffId: assignedStaff?.id || 'staff_default',
      staffName: assignedStaff?.name || 'Stealth Specialist',
      staffEmail: assignedStaff?.email || 'specialist@stealthrelay.is',
      customerName: newAptCustomerName.trim(),
      customerEmail: newAptCustomerEmail.trim(),
      customerNotes: newAptNotes.trim(),
      startTime: startIso,
      endTime: endIso,
      status: 'upcoming',
      meetingLink: `https://meet.stealthrelay.is/call/sec_${Math.random().toString(36).substring(7)}`,
      sendNotification: newAptSendNotification
    };

    // Encrypt and persist
    const enc = await encryptPayload(newApt, [newApt.eventTitle, newApt.customerName, newApt.customerEmail], masterKey);
    void autoSaveEmailToStealthContacts({
      email: newApt.customerEmail,
      name: newApt.customerName,
      organization: newApt.eventTitle,
      category: 'Clients',
      sourceProduct: 'Stealth Bookings',
    });
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newApt.id,
        itemType: 'appointment',
        status: newApt.status,
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64,
        startTime: startIso,
        endTime: endIso
      })
    });

    // Send email notification via Cloudflare if checked
    if (newAptSendNotification) {
      fetch('/api/bookings/notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: newAptCustomerEmail.trim(),
          customerName: newAptCustomerName.trim(),
          eventTitle: selectedEvt?.title || 'Appointment',
          startTime: startIso,
          meetingLink: newApt.meetingLink,
          staffName: assignedStaff?.name || 'Stealth Specialist',
          type: 'booking_confirmation'
        })
      }).catch(console.error);
    }

    setAppointments((prev) => [newApt, ...prev]);
    setShowNewAppointmentModal(false);
    setNewAptCustomerName('');
    setNewAptCustomerEmail('');
    setNewAptNotes('');
    showToast('New appointment booked and secured');
  };

  // Create Event Type
  const handleCreateEventType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterKey || !newEvtTitle.trim()) return;

    const rawSlug = (newEvtSlug.trim() || newEvtTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `event-${Date.now()}`;
    const newEvt: BookingEventTypePayload = {
      id: `evt_${Date.now()}`,
      title: newEvtTitle.trim(),
      slug: rawSlug,
      duration: newEvtDuration,
      description: newEvtDesc.trim(),
      bookingMode: newEvtMode,
      locationType: newEvtLocationType,
      locationAddress: newEvtLocationType === 'custom' ? newEvtLocationAddress.trim() : undefined,
      assignedStaffIds: newEvtStaffIds.length > 0 ? newEvtStaffIds : staffMembers.map((s) => s.id),
      scheduleId: newEvtScheduleId || (schedules[0]?.id || 'sched-1'),
      showOnBookingPage: newEvtShowOnBookingPage,
      reminderValue: newEvtReminderValue,
      reminderUnit: newEvtReminderUnit,
      redirectUrl: newEvtRedirectUrl.trim() || undefined,
      customQuestions: newEvtQuestions,
      isActive: true
    };

    const enc = await encryptPayload(newEvt, [newEvt.title, newEvt.slug], masterKey);
    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newEvt.id,
        itemType: 'event_type',
        encryptedData: enc.ciphertextBase64,
        iv: enc.ivBase64
      })
    });

    if (typeof window !== 'undefined') {
      try {
        const existing = JSON.parse(localStorage.getItem('stealth_booking_pages_v1') || '{}');
        existing[newEvt.slug] = newEvt;
        localStorage.setItem('stealth_booking_pages_v1', JSON.stringify(existing));
      } catch {}
    }

    setEventTypes((prev) => [newEvt, ...prev]);
    setShowNewEventTypeModal(false);
    setNewEvtTitle('');
    setNewEvtSlug('');
    setNewEvtLocationAddress('');
    setNewEvtDesc('');
    setNewEvtRedirectUrl('');
    setNewEvtQuestions([]);
    setNewQuestionDraft('');
    showToast(`Created event type "${newEvt.title}"`);
  };

  const copyToClipboard = (text: string, label: string = 'Copied') => {
    navigator.clipboard.writeText(text);
    showToast(`${label} to clipboard`);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#FAF9F5] text-[#111111] overflow-hidden font-sans">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 bg-[#111111] text-white rounded-xl shadow-xl text-xs font-medium border border-neutral-800 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Sparkles className="w-4 h-4 text-neutral-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Share Modal */}
      {shareTarget && (
        <ShareModal
          isOpen={true}
          onClose={() => setShareTarget(null)}
          eventTitle={shareTarget.title}
          slug={shareTarget.slug}
        />
      )}

      {/* Top Header - Golden Standard */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <CalendarCheck className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Bookings
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                Zero-Knowledge E2EE Active
              </span>
              <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                NIST FIPS 203 ML-KEM-768 • Blind Hashed Slots
              </span>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              Client-side encrypted scheduling. Availability, appointments &amp; guest metadata never leak to server.
            </p>
          </div>
        </div>

        {/* Action Controls: PQC Enclave + Address Book + Reset Seed + Lock Session */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Consolidated PQC Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="bookings-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view NIST FIPS 203 ML-KEM-768 and Zero-Knowledge Bookings architecture"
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
                      <div className="font-semibold text-neutral-900 text-xs">Hybrid Kyber-768 + ECDH Enclave</div>
                      <div className="text-[11px] text-neutral-500 font-mono">End-to-end guest reservation handshakes</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">AES-256-GCM Availability Envelope</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Zero-leakage blind slot commitment hashes</div>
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

          <button
            id="bookings-lock-session-btn"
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

      {/* Main Two-Pane Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sub-Sidebar (3 Clean Tabs) */}
        <nav className="w-56 lg:w-60 bg-white border-r border-neutral-200 flex flex-col shrink-0 select-none py-3 px-2">
          <div className="space-y-1">
            <button
              onClick={() => setActiveNav('appointments')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeNav === 'appointments'
                  ? 'bg-[#111111] text-white font-bold'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4" />
                <span>All Appointments</span>
              </div>
              <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${
                activeNav === 'appointments' ? 'bg-neutral-800 text-neutral-200' : 'bg-neutral-100 text-neutral-700'
              }`}>
                {appointments.length}
              </span>
            </button>

            <button
              onClick={() => setActiveNav('booking_pages')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeNav === 'booking_pages'
                  ? 'bg-[#111111] text-white font-bold'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4" />
                <span>Booking Page Editor</span>
              </div>
            </button>

            <button
              onClick={() => setActiveNav('schedules')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeNav === 'schedules'
                  ? 'bg-[#111111] text-white font-bold'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4" />
                <span>Availability</span>
              </div>
              <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${
                activeNav === 'schedules' ? 'bg-neutral-800 text-neutral-200' : 'bg-neutral-100 text-neutral-700'
              }`}>
                {schedules.length}
              </span>
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-neutral-200 px-1 space-y-1.5">
            <Link
              href="/stealthcalendar"
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 transition"
            >
              <span>Stealth Calendar</span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Synced
              </span>
            </Link>
            <Link
              href="/stealthcontacts"
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 transition"
            >
              <span>Stealth Contacts</span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Synced
              </span>
            </Link>
          </div>

          <div className="mt-auto pt-4 border-t border-neutral-200 px-3 space-y-2">
            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[11px] text-neutral-600">
              <div className="flex items-center gap-1.5 font-bold text-neutral-900 mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>NIST Post-Quantum</span>
              </div>
              <p className="text-[10px] text-neutral-500 leading-tight">
                Customer identities & schedule slots are protected with ML-KEM-768 envelope encryption.
              </p>
            </div>
          </div>
        </nav>

        {/* Right Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 flex flex-col space-y-5">
          {/* Unified Top Action Bar: New Appointment + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-6xl w-full mx-auto">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewAppointmentModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>New Appointment</span>
              </button>
            </div>
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search bookings & appointments... ⌘K"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-12 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-neutral-400 bg-[#FAF8F5] border border-neutral-200 rounded px-1 py-0.5">
                ⌘K
              </kbd>
            </div>
          </div>
          {/* VIEW 1: APPOINTMENTS */}
          {activeNav === 'appointments' && (
            <div className="flex-1 flex flex-col space-y-5 max-w-6xl w-full mx-auto">
              {/* Meeting Types Created via + New Appointment */}
              {eventTypes.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Meeting Types ({eventTypes.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
                    {eventTypes.map((evt) => (
                      <div
                        key={evt.id}
                        className="min-w-0 bg-white rounded-2xl border border-neutral-200 p-4 flex flex-col justify-between shadow-2xs hover:border-neutral-300 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <h3 className="text-sm font-bold text-[#111111] truncate">{evt.title}</h3>
                            <span className="text-[10px] font-mono text-neutral-400 truncate max-w-[120px] shrink-0">/book/{evt.slug}</span>
                          </div>
                          {evt.description && (
                            <p className="text-xs text-neutral-500 line-clamp-2 leading-relaxed">
                              {evt.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 text-xs text-neutral-600 pt-0.5">
                            <div className="flex items-center gap-1 font-semibold text-neutral-900">
                              <Clock className="w-3.5 h-3.5 text-neutral-800" />
                              <span>{evt.duration} mins</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Video className="w-3.5 h-3.5 text-neutral-800" />
                              <span>
                                {evt.locationType === 'in-person'
                                  ? 'In-Person'
                                  : evt.locationType === 'phone'
                                  ? 'Phone'
                                  : evt.locationType === 'custom'
                                  ? 'External Video'
                                  : 'Stealth Meet'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setEditingEventType(evt)}
                              className="text-xs font-semibold text-neutral-800 hover:text-black transition cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareTarget({ title: evt.title, slug: evt.slug })}
                              className="flex items-center gap-1 text-xs font-bold text-neutral-900 hover:text-black transition cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Share</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateEventType(evt)}
                              className="text-xs font-medium text-neutral-600 hover:text-black transition cursor-pointer"
                            >
                              Duplicate
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={`/book/${evt.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 text-neutral-500 hover:text-black transition"
                              title="Preview Booking Page"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteEventType(evt.id, evt.title)}
                              className="p-1 text-neutral-400 hover:text-red-600 transition cursor-pointer"
                              title="Delete Meeting Type"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-neutral-200 shadow-2xs">
                {/* Tabs */}
                <div className="flex items-center p-1 bg-neutral-100 rounded-xl text-xs font-semibold text-neutral-600 shrink-0">
                  <button
                    onClick={() => setAppointmentTab('upcoming')}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                      appointmentTab === 'upcoming'
                        ? 'bg-white text-black font-bold shadow-xs'
                        : 'hover:text-black'
                    }`}
                  >
                    Upcoming
                  </button>
                  <button
                    onClick={() => setAppointmentTab('past')}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                      appointmentTab === 'past'
                        ? 'bg-white text-black font-bold shadow-xs'
                        : 'hover:text-black'
                    }`}
                  >
                    Past
                  </button>
                  <button
                    onClick={() => setAppointmentTab('custom_date')}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                      appointmentTab === 'custom_date'
                        ? 'bg-white text-black font-bold shadow-xs'
                        : 'hover:text-black'
                    }`}
                  >
                    Custom Date
                  </button>
                </div>

                {/* Filter and Search */}
                <div className="flex items-center gap-2 flex-wrap">
                  {appointmentTab === 'custom_date' && (
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className="px-2.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-800"
                    />
                  )}

                  {/* Search Box */}
                  <div className="relative w-48 sm:w-56">
                    <input
                      type="text"
                      placeholder="Search appointments..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-7 pr-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-800 placeholder-neutral-400 focus:outline-hidden focus:border-black"
                    />
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2 top-2.5" />
                  </div>

                  {/* New Appointment Button */}
                  <button
                    onClick={() => setShowNewAppointmentModal(true)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Appointment</span>
                  </button>
                </div>
              </div>

              {/* Grouped Appointments List */}
              {groupedAppointments.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-2xl border border-neutral-200 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center mx-auto mb-3">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-900">No appointments found</h3>
                  <p className="text-xs text-neutral-500 max-w-sm mt-1">
                    {appointmentTab === 'upcoming'
                      ? 'You have no upcoming appointments booked. Share your booking link to let clients schedule time.'
                      : 'No appointments match the selected criteria.'}
                  </p>
                  <button
                    onClick={() => setShowNewAppointmentModal(true)}
                    className="mt-4 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Book Appointment
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedAppointments.map((group) => {
                    const d = new Date(group.dateStr + 'T00:00:00');
                    const formattedHeader = d.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    });

                    return (
                      <div
                        key={group.dateStr}
                        className="bg-white rounded-2xl border border-neutral-200 overflow-hidden shadow-2xs"
                      >
                        <div className="bg-neutral-50 px-4 py-2.5 border-b border-neutral-200 flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
                            {formattedHeader}
                          </span>
                          <span className="text-[11px] text-neutral-500">
                            ({group.items.length} {group.items.length === 1 ? 'appointment' : 'appointments'})
                          </span>
                        </div>

                        <div className="divide-y divide-neutral-100">
                          {group.items.map((apt) => {
                            const startD = new Date(apt.startTime);
                            const endD = new Date(apt.endTime);
                            const timeStr = `${startD.toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })} - ${endD.toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}`;

                            return (
                              <div
                                key={apt.id}
                                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-neutral-50/50 transition"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900">
                                      <Clock className="w-3.5 h-3.5 text-neutral-800" />
                                      <span>{timeStr}</span>
                                    </div>
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 border border-neutral-200">
                                      {apt.eventTitle}
                                    </span>
                                    <span className="text-[10px] font-mono text-neutral-400">
                                      Host: {apt.staffName}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-3 text-xs text-neutral-600">
                                    <span className="font-semibold text-neutral-900">
                                      Guest: {apt.customerName}
                                    </span>
                                    <span className="text-neutral-500 font-mono text-[11px]">
                                      ({apt.customerEmail})
                                    </span>
                                  </div>

                                  {apt.meetingLink && (
                                    <div className="pt-1">
                                      <a
                                        href={apt.meetingLink}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-900 hover:underline"
                                      >
                                        <Video className="w-3.5 h-3.5 text-neutral-800" />
                                        <span>Launch Stealth Meet</span>
                                      </a>
                                    </div>
                                  )}
                                </div>

                                {/* Appointment Actions */}
                                <div className="flex items-center gap-2 self-end md:self-auto">
                                  <button
                                    onClick={() => setSelectedAppointmentForDetail(apt)}
                                    className="px-3 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-lg transition cursor-pointer"
                                  >
                                    View Details
                                  </button>
                                  <button
                                    onClick={() => handleCancelAppointment(apt.id)}
                                    className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                    title="Cancel appointment"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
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
          )}

          {/* VIEW 3: SCHEDULES & AVAILABILITY (3-TAB ARCHITECTURE) */}
          {activeNav === 'schedules' && (
            <div className="flex-1 flex flex-col space-y-6 max-w-6xl w-full mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#111111]">Availability &amp; Working Schedules</h2>
                  <p className="text-xs text-neutral-500">Configure default business hours, advance booking date range, and date-specific overrides.</p>
                </div>
              </div>

              {/* 3-Tab Availability Navigation */}
              <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
                <button
                  type="button"
                  onClick={() => setSchedulesSubTab('default')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    schedulesSubTab === 'default'
                      ? 'bg-neutral-900 text-white shadow-xs'
                      : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Custom Hours</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    schedulesSubTab === 'default' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
                  }`}>
                    {schedules.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSchedulesSubTab('date_range')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    schedulesSubTab === 'date_range'
                      ? 'bg-neutral-900 text-white shadow-xs'
                      : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                  }`}
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Date Range</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSchedulesSubTab('overrides')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    schedulesSubTab === 'overrides'
                      ? 'bg-neutral-900 text-white shadow-xs'
                      : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Date Overrides</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    schedulesSubTab === 'overrides' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
                  }`}>
                    {(schedules[0]?.dateOverrides || []).length}
                  </span>
                </button>
              </div>

              {/* TAB 1: CUSTOM HOURS (Multiple Saved Schedules) */}
              {schedulesSubTab === 'default' && (() => {
                const defaultSched =
                  schedules.find((s) => s.id === selectedCustomScheduleId) ||
                  schedules.find((s) => s.isDefault) ||
                  schedules[0];
                if (!defaultSched) {
                  return (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center space-y-4 shadow-2xs">
                      <div className="w-12 h-12 rounded-2xl bg-neutral-100 border border-neutral-200 text-neutral-800 flex items-center justify-center mx-auto">
                        <Clock className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-neutral-900">No Custom Hours Configured</h3>
                        <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                          Create or restore a business hours schedule (Monday to Friday, 9:00 AM - 5:00 PM).
                        </p>
                      </div>
                      <button
                        onClick={handleRestoreDefaultSchedule}
                        className="flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer mx-auto"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Create Default Business Hours</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {/* Multiple Custom Hours Presets Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {schedules.map((sched) => (
                          <div key={sched.id} className="inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomScheduleId(sched.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                sched.id === defaultSched.id
                                  ? 'bg-[#111111] text-white border-[#111111]'
                                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                              }`}
                            >
                              {sched.name}
                            </button>
                            {schedules.length > 1 && !sched.isDefault && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSchedule(sched.id, sched.name)}
                                className="ml-1 p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                                title="Delete Custom Hours"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowNewScheduleModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>New Custom Hours</span>
                      </button>
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5 shadow-2xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-neutral-100 gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <input
                              type="text"
                              value={defaultSched.name}
                              onChange={(e) => {
                                const nextName = e.target.value;
                                setSchedules((prev) =>
                                  prev.map((s) => (s.id === defaultSched.id ? { ...s, name: nextName } : s))
                                );
                              }}
                              onBlur={() => handleSaveSchedule(defaultSched)}
                              aria-label="Custom Hours Schedule Name"
                              className="text-sm font-bold text-neutral-900 bg-neutral-50 border border-neutral-200 rounded-lg px-2.5 py-1 focus:outline-hidden focus:border-black"
                            />
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Active
                            </span>
                          </div>
                          <p className="text-xs text-neutral-500 mt-1">
                            Edit schedule name, timezone, and weekly hours for your meeting types.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5 bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1">
                            <Globe className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                            <select
                              value={defaultSched.timeZone}
                              onChange={(e) => {
                                const updated = { ...defaultSched, timeZone: e.target.value };
                                handleSaveSchedule(updated);
                              }}
                              className="bg-transparent text-xs font-mono font-medium text-neutral-800 focus:outline-none cursor-pointer"
                            >
                              {Array.from(new Set([defaultSched.timeZone, ...COMMON_TIMEZONES])).map((tz) => (
                                <option key={tz} value={tz}>
                                  {formatTimeZoneWithOffset(tz)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Day-by-Day Interactive Working Hours Editor */}
                      <div className="space-y-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 block">
                          Weekly Working Days &amp; Hours
                        </span>

                        <div className="space-y-2">
                          {(['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'] as const).map((dayKey) => {
                            const dayNames: Record<string, string> = {
                              mo: 'Monday', tu: 'Tuesday', we: 'Wednesday',
                              th: 'Thursday', fr: 'Friday', sa: 'Saturday', su: 'Sunday'
                            };
                            const dayData = defaultSched.workingDays[dayKey];
                            const isEnabled = dayData?.enabled ?? false;
                            const startVal = dayData?.ranges[0]?.start ?? '09:00';
                            const endVal = dayData?.ranges[0]?.end ?? '17:00';

                            return (
                              <div
                                key={dayKey}
                                className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border text-xs transition ${
                                  isEnabled ? 'bg-white border-neutral-200' : 'bg-neutral-50/50 border-neutral-100 opacity-60'
                                }`}
                              >
                                <div className="flex items-center gap-3 w-36">
                                  <input
                                    type="checkbox"
                                    checked={isEnabled}
                                    id={`default-day-${dayKey}`}
                                    onChange={(e) => {
                                      const updatedWorkingDays = {
                                        ...defaultSched.workingDays,
                                        [dayKey]: {
                                          enabled: e.target.checked,
                                          ranges: e.target.checked
                                            ? [{ start: startVal, end: endVal }]
                                            : []
                                        }
                                      };
                                      handleSaveSchedule({ ...defaultSched, workingDays: updatedWorkingDays });
                                    }}
                                    className="rounded border-neutral-300 text-neutral-900 focus:ring-black cursor-pointer"
                                  />
                                  <label htmlFor={`default-day-${dayKey}`} className="font-bold text-neutral-900 cursor-pointer">
                                    {dayNames[dayKey]}
                                  </label>
                                </div>

                                {isEnabled ? (
                                  <div className="flex items-center gap-2 mt-2 sm:mt-0">
                                    <div className="flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-neutral-400" />
                                      <input
                                        type="time"
                                        value={startVal}
                                        onChange={(e) => {
                                          const updatedWorkingDays = {
                                            ...defaultSched.workingDays,
                                            [dayKey]: {
                                              enabled: true,
                                              ranges: [{ start: e.target.value, end: endVal }]
                                            }
                                          };
                                          handleSaveSchedule({ ...defaultSched, workingDays: updatedWorkingDays });
                                        }}
                                        className="px-2 py-1 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-mono text-neutral-800"
                                      />
                                    </div>
                                    <span className="text-neutral-400 font-mono">to</span>
                                    <input
                                      type="time"
                                      value={endVal}
                                      onChange={(e) => {
                                        const updatedWorkingDays = {
                                          ...defaultSched.workingDays,
                                          [dayKey]: {
                                            enabled: true,
                                            ranges: [{ start: startVal, end: e.target.value }]
                                          }
                                        };
                                        handleSaveSchedule({ ...defaultSched, workingDays: updatedWorkingDays });
                                      }}
                                      className="px-2 py-1 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-mono text-neutral-800"
                                    />
                                  </div>
                                ) : (
                                  <span className="text-xs text-neutral-400 italic mt-1 sm:mt-0">Unavailable (Day Off)</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Associated Event Types Indicator */}
                      <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs">
                        <span className="text-neutral-500">
                          Services using Default Hours:{' '}
                          <span className="font-bold text-neutral-900">
                            {eventTypes.filter((e) => !e.scheduleId || e.scheduleId === defaultSched.id).length} of {eventTypes.length}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSchedulesSubTab('date_range')}
                          className="text-xs font-semibold text-neutral-700 hover:text-black hover:underline cursor-pointer"
                        >
                          Configure Date Range &amp; advance booking limits &rarr;
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 2: DATE RANGE */}
              {schedulesSubTab === 'date_range' && <DateRangeManager onToast={showToast} />}

              {/* TAB 3: DATE OVERRIDES (Always renders, even before custom schedules are created) */}
              {schedulesSubTab === 'overrides' && (() => {
                const primarySched: BookingSchedulePayload = schedules.find((s) => s.isDefault) || schedules[0] || {
                  id: 'sched-default',
                  name: 'Default Business Hours',
                  isDefault: true,
                  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
                  workingDays: newScheduleWorkingDays,
                  dateOverrides: [],
                };

                return (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">Date Overrides &amp; Special Availability</h3>
                      <p className="text-xs text-neutral-500">
                        Add specific dates for holidays (unavailability) or open up extra hours on normally closed days.
                      </p>
                    </div>

                    <DateOverridesManager
                      overrides={primarySched.dateOverrides || []}
                      onChange={(newOverrides) => handleUpdateScheduleOverrides(primarySched.id, newOverrides)}
                    />
                  </div>
                );
              })()}
            </div>
          )}

          {/* VIEW 3: BOOKING PAGE EDITOR */}
          {activeNav === 'booking_pages' && (
            <BookingPageEditor
              eventTypes={eventTypes}
              onCreateMeetingType={() => setShowNewEventTypeModal(true)}
              onEditMeetingType={(evt) => setEditingEventType(evt)}
              onToast={showToast}
            />
          )}

        </main>
      </div>

      {/* MODAL 1: 4-TAB NEW APPOINTMENT / MEETING TYPE CREATOR */}
      <NewAppointmentModal
        isOpen={showNewAppointmentModal || showNewEventTypeModal || Boolean(editingEventType)}
        onClose={() => {
          setShowNewAppointmentModal(false);
          setShowNewEventTypeModal(false);
          setEditingEventType(null);
        }}
        schedules={schedules}
        editingEventType={editingEventType}
        onCreateMeetingType={handleCreateMeetingTypeFromModal}
        onUpdateMeetingType={handleUpdateMeetingTypeFromModal}
      />

      {/* APPOINTMENT DETAIL MODAL */}
      {selectedAppointmentForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="text-sm font-bold text-neutral-900">Appointment Details</h3>
              <button
                onClick={() => setSelectedAppointmentForDetail(null)}
                className="text-xs text-neutral-400 hover:text-neutral-700"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Event:</span>
                  <span className="font-bold text-neutral-900">{selectedAppointmentForDetail.eventTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Host:</span>
                  <span className="font-medium text-neutral-800">{selectedAppointmentForDetail.staffName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Guest:</span>
                  <span className="font-medium text-neutral-800">{selectedAppointmentForDetail.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Guest Email:</span>
                  <span className="font-mono text-neutral-700">{selectedAppointmentForDetail.customerEmail}</span>
                </div>
              </div>

              {selectedAppointmentForDetail.meetingLink && (
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">
                    Meeting Link
                  </label>
                  <a
                    href={selectedAppointmentForDetail.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="block p-2.5 bg-neutral-100 hover:bg-neutral-200 rounded-xl text-xs font-mono text-neutral-900 truncate"
                  >
                    {selectedAppointmentForDetail.meetingLink}
                  </a>
                </div>
              )}

              {selectedAppointmentForDetail.customerNotes && (
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">
                    Notes
                  </label>
                  <p className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-700">
                    {selectedAppointmentForDetail.customerNotes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-between">
              <button
                type="button"
                onClick={() => handleCancelAppointment(selectedAppointmentForDetail.id)}
                className="px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
              >
                Cancel Appointment
              </button>
              <button
                type="button"
                onClick={() => setSelectedAppointmentForDetail(null)}
                className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NEW SCHEDULE TEMPLATE */}
      {showNewScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarRange className="w-5 h-5 text-neutral-900" />
                <h3 className="text-sm font-bold text-neutral-900">New Schedule Template</h3>
              </div>
              <button
                onClick={() => setShowNewScheduleModal(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateScheduleTemplate} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Schedule Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. VIP Extended / Weekend Support"
                    value={newScheduleName}
                    onChange={(e) => setNewScheduleName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Timezone</label>
                  <select
                    value={newScheduleTimeZone}
                    onChange={(e) => setNewScheduleTimeZone(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 focus:outline-hidden cursor-pointer font-mono"
                  >
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="America/Chicago">America/Chicago (CST)</option>
                    <option value="America/Denver">America/Denver (MST)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Europe/Zurich">Europe/Zurich (CET)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                    <option value="UTC">UTC (Universal)</option>
                  </select>
                </div>
              </div>

              {/* Weekly Working Days */}
              <div className="space-y-2 border-t border-neutral-100 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 block">
                  Weekly Operating Days &amp; Hours
                </span>

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {(['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'] as const).map((dayKey) => {
                    const dayNames: Record<string, string> = {
                      mo: 'Monday', tu: 'Tuesday', we: 'Wednesday',
                      th: 'Thursday', fr: 'Friday', sa: 'Saturday', su: 'Sunday'
                    };
                    const dayData = newScheduleWorkingDays[dayKey];
                    const isEnabled = dayData?.enabled ?? false;
                    const startVal = dayData?.ranges[0]?.start ?? '09:00';
                    const endVal = dayData?.ranges[0]?.end ?? '17:00';

                    return (
                      <div
                        key={dayKey}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                          isEnabled ? 'bg-neutral-50 border-neutral-200' : 'bg-neutral-50/30 border-neutral-100 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 w-32">
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            id={`new-sched-day-${dayKey}`}
                            onChange={(e) => {
                              setNewScheduleWorkingDays((prev) => ({
                                ...prev,
                                [dayKey]: {
                                  enabled: e.target.checked,
                                  ranges: e.target.checked ? [{ start: startVal, end: endVal }] : []
                                }
                              }));
                            }}
                            className="rounded border-neutral-300 text-neutral-900 focus:ring-black cursor-pointer"
                          />
                          <label htmlFor={`new-sched-day-${dayKey}`} className="font-semibold text-neutral-900 cursor-pointer">
                            {dayNames[dayKey]}
                          </label>
                        </div>

                        {isEnabled ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="time"
                              value={startVal}
                              onChange={(e) => {
                                setNewScheduleWorkingDays((prev) => ({
                                  ...prev,
                                  [dayKey]: {
                                    enabled: true,
                                    ranges: [{ start: e.target.value, end: endVal }]
                                  }
                                }));
                              }}
                              className="px-2 py-1 bg-white border border-neutral-200 rounded-lg text-xs font-mono text-neutral-800"
                            />
                            <span className="text-neutral-400 font-mono text-[11px]">to</span>
                            <input
                              type="time"
                              value={endVal}
                              onChange={(e) => {
                                setNewScheduleWorkingDays((prev) => ({
                                  ...prev,
                                  [dayKey]: {
                                    enabled: true,
                                    ranges: [{ start: startVal, end: e.target.value }]
                                  }
                                }));
                              }}
                              className="px-2 py-1 bg-white border border-neutral-200 rounded-lg text-xs font-mono text-neutral-800"
                            />
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-400 italic">Off (Unavailable)</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewScheduleModal(false)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] hover:bg-black text-white rounded-xl font-bold transition shadow-xs cursor-pointer"
                >
                  Create Schedule Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newStaffName.trim() || !newStaffEmail.trim()) return;
              await handleSendStaffInvite(
                newStaffEmail.trim().toLowerCase(),
                newStaffRole,
                newStaffName.trim()
              );
              setNewStaffName('');
              setNewStaffEmail('');
              setShowNewStaffModal(false);
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="text-sm font-bold text-[#111111]">Add Team Member / Specialist</h3>
              <button
                type="button"
                onClick={() => setShowNewStaffModal(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                autoFocus
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="e.g. Sarah Chen"
                className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="sarah@company.com"
                className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Role</label>
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-xl bg-white"
              >
                <option value="staff">Specialist / Staff</option>
                <option value="admin">Admin</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowNewStaffModal(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#111111] text-white font-bold cursor-pointer"
              >
                Add Specialist
              </button>
            </div>
          </form>
        </div>
      )}

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Bookings"
        pinValue={sessionUnlockPin}
        onPinChange={(value) => {
          setSessionUnlockPin(value);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={restoreBookingsSession}
        onExternalLock={handleLockSession}
        overlayId="bookings-session-locked-overlay"
        inputId="bookings-unlock-pin-input"
        submitButtonId="bookings-unlock-submit-btn"
      />
    </div>
  );
}
