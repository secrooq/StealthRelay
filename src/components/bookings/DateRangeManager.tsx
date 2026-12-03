'use client';

import React, { useState, useEffect } from 'react';
import { CalendarRange, Check, Plus, Trash2 } from 'lucide-react';
import { saveToStealthVault, loadFromStealthVault } from '@/lib/vaultStorage';

export interface BookingDateRangePreset {
  id: string;
  name: string;
  mode: 'date_range' | 'rolling_days' | 'indefinite';
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endDate: string;   // YYYY-MM-DD
  endTime: string;   // HH:mm
  rollingDays: number;
}

export const DATE_RANGE_PRESETS_KEY = 'stealth_booking_date_range_presets_v1';
export const DATE_RANGE_LEGACY_KEY = 'stealth_booking_date_range_v1';

function formatReadableDateTime(dateStr: string, timeStr: string): string {
  if (!dateStr) return '—';
  try {
    const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
    const [hh, mm] = (timeStr || '09:00').split(':').map((n) => parseInt(n, 10));
    const dt = new Date(y, m - 1, d, hh, mm);
    const datePart = dt.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = dt.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} at ${timePart}`;
  } catch {
    return `${dateStr} ${timeStr}`;
  }
}

function createDefaultPreset(): BookingDateRangePreset {
  const today = new Date();
  const end = new Date(today);
  end.setDate(end.getDate() + 27);
  const toIsoDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  return {
    id: 'range-default',
    name: 'Default Date Range',
    mode: 'date_range',
    startDate: toIsoDate(today),
    startTime: '21:00',
    endDate: toIsoDate(end),
    endTime: '21:00',
    rollingDays: 60,
  };
}

export default function DateRangeManager({ onToast }: { onToast: (msg: string) => void }) {
  const [presets, setPresets] = useState<BookingDateRangePreset[]>(() => {
    if (typeof window === 'undefined') return [createDefaultPreset()];
    try {
      const rawList = localStorage.getItem(DATE_RANGE_PRESETS_KEY);
      if (rawList) {
        const parsed = JSON.parse(rawList);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const legacyRaw = localStorage.getItem(DATE_RANGE_LEGACY_KEY);
      if (legacyRaw) {
        return [{ ...createDefaultPreset(), ...JSON.parse(legacyRaw), id: 'range-default', name: 'Default Date Range' }];
      }
    } catch {}
    return [createDefaultPreset()];
  });

  const [selectedId, setSelectedId] = useState<string>(() => presets[0]?.id || 'range-default');

  const activePreset = presets.find((p) => p.id === selectedId) || presets[0];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(DATE_RANGE_PRESETS_KEY, JSON.stringify(presets));
      if (presets[0]) {
        localStorage.setItem(DATE_RANGE_LEGACY_KEY, JSON.stringify(presets[0]));
      }
    } catch {}
  }, [presets]);

  const updateActive = (patch: Partial<BookingDateRangePreset>) => {
    if (!activePreset) return;
    setPresets((prev) =>
      prev.map((p) => (p.id === activePreset.id ? { ...p, ...patch } : p))
    );
  };

  const handleCreateNew = () => {
    const newPreset: BookingDateRangePreset = {
      ...createDefaultPreset(),
      id: `range-${Date.now()}`,
      name: `Date Range ${presets.length + 1}`,
    };
    setPresets((prev) => [...prev, newPreset]);
    setSelectedId(newPreset.id);
    onToast(`Created "${newPreset.name}"`);
  };

  const handleDeletePreset = (id: string) => {
    if (presets.length <= 1) {
      onToast('At least one Date Range preset is required');
      return;
    }
    const next = presets.filter((p) => p.id !== id);
    setPresets(next);
    if (selectedId === id && next[0]) setSelectedId(next[0].id);
    onToast('Date Range deleted');
  };

  useEffect(() => {
    void loadFromStealthVault<BookingDateRangePreset[]>('bookings', 'date_ranges').then((remote) => {
      if (Array.isArray(remote) && remote.length > 0) {
        setPresets(remote);
      }
    });
  }, []);

  const handleSave = () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DATE_RANGE_PRESETS_KEY, JSON.stringify(presets));
        if (activePreset) {
          localStorage.setItem(DATE_RANGE_LEGACY_KEY, JSON.stringify(activePreset));
        }
      } catch {}
    }
    void saveToStealthVault('bookings', 'date_ranges', presets);
    onToast(`Saved "${activePreset?.name || 'Date Range'}" to Stealth Vault`);
  };

  if (!activePreset) return null;

  return (
    <div className="space-y-4 max-w-3xl">
      {/* Saved Date Range Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <div key={p.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  p.id === activePreset.id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                {p.name}
              </button>
              {presets.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeletePreset(p.id)}
                  className="ml-1 p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                  title="Delete Date Range"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Date Range</span>
        </button>
      </div>

      {/* Editor Card */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Date Range</h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Set how far in advance people can book meetings with you.
            </p>
          </div>
          <div className="sm:w-56">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">
              Preset Name
            </label>
            <input
              type="text"
              value={activePreset.name}
              onChange={(e) => updateActive({ name: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 focus:outline-hidden focus:border-black"
            />
          </div>
        </div>

        {/* Mode Options */}
        <div className="space-y-3 text-xs">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-neutral-200 hover:bg-neutral-50/70 cursor-pointer">
            <input
              type="radio"
              name="dateRangeMode"
              checked={activePreset.mode === 'date_range'}
              onChange={() => updateActive({ mode: 'date_range' })}
              className="mt-0.5 accent-[#111111]"
            />
            <div className="flex-1 space-y-3">
              <div>
                <span className="font-bold text-neutral-900 block">Within a date range</span>
                <span className="text-[11px] text-neutral-500">
                  Choose exact start and end dates &amp; times when bookings are open.
                </span>
              </div>

              {activePreset.mode === 'date_range' && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={activePreset.startDate}
                        onChange={(e) => updateActive({ startDate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={activePreset.startTime}
                        onChange={(e) => updateActive({ startTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={activePreset.endDate}
                        min={activePreset.startDate}
                        onChange={(e) => updateActive({ endDate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                        End Time
                      </label>
                      <input
                        type="time"
                        value={activePreset.endTime}
                        onChange={(e) => updateActive({ endTime: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center gap-2 text-xs text-neutral-800">
                    <CalendarRange className="w-4 h-4 text-neutral-700 shrink-0" />
                    <span>
                      You are available from{' '}
                      <strong>{formatReadableDateTime(activePreset.startDate, activePreset.startTime)}</strong>{' '}
                      until{' '}
                      <strong>{formatReadableDateTime(activePreset.endDate, activePreset.endTime)}</strong>.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-neutral-200 hover:bg-neutral-50/70 cursor-pointer">
            <input
              type="radio"
              name="dateRangeMode"
              checked={activePreset.mode === 'rolling_days'}
              onChange={() => updateActive({ mode: 'rolling_days' })}
              className="mt-0.5 accent-[#111111]"
            />
            <div className="flex-1 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-neutral-900 block">Rolling days into the future</span>
                <span className="text-[11px] text-neutral-500">
                  Allow invitees to book up to N calendar days ahead.
                </span>
              </div>
              {activePreset.mode === 'rolling_days' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={activePreset.rollingDays}
                    onChange={(e) =>
                      updateActive({ rollingDays: Math.max(1, Number(e.target.value) || 30) })
                    }
                    className="w-20 px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-900"
                  />
                  <span className="text-[11px] text-neutral-600">days</span>
                </div>
              )}
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-neutral-200 hover:bg-neutral-50/70 cursor-pointer">
            <input
              type="radio"
              name="dateRangeMode"
              checked={activePreset.mode === 'indefinite'}
              onChange={() => updateActive({ mode: 'indefinite' })}
              className="mt-0.5 accent-[#111111]"
            />
            <div>
              <span className="font-bold text-neutral-900 block">Indefinitely into the future</span>
              <span className="text-[11px] text-neutral-500">
                No advance booking date limit.
              </span>
            </div>
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Date Range</span>
          </button>
        </div>
      </div>
    </div>
  );
}
