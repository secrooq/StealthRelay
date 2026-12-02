'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Calendar, Clock, AlertCircle, Ban, ChevronDown } from 'lucide-react';
import { DateOverride } from '@/lib/bookingsCrypto';
import InteractiveCalendar from '@/components/bookings/InteractiveCalendar';

interface DateOverridesManagerProps {
  overrides: DateOverride[];
  onChange: (overrides: DateOverride[]) => void;
}

export default function DateOverridesManager({ overrides, onChange }: DateOverridesManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date>(() => new Date());
  const [isAvailable, setIsAvailable] = useState(false); // false = Unavailable/Blocked, true = Additional Availability
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');

  const selectedDateStr = selectedCalendarDate.toISOString().split('T')[0];

  const handleAddOverride = (e: React.FormEvent) => {
    e.preventDefault();

    const existingIndex = overrides.findIndex((o) => o.date === selectedDateStr);
    const newOverride: DateOverride = {
      id: `override_${Date.now()}`,
      date: selectedDateStr,
      isAvailable,
      ranges: isAvailable ? [{ start: startTime, end: endTime }] : []
    };

    if (existingIndex >= 0) {
      const updated = [...overrides];
      updated[existingIndex] = newOverride;
      onChange(updated);
    } else {
      onChange([...overrides, newOverride]);
    }

    setShowAddForm(false);
  };

  const handleDeleteOverride = (id: string) => {
    onChange(overrides.filter((o) => o.id !== id));
  };

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <span>Date Overrides</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-neutral-100 text-neutral-700 font-mono">
              {overrides.length}
            </span>
          </h3>
          <p className="text-[11px] text-neutral-500">
            Block specific dates (holidays/vacations) or apply custom hours for a single day.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Override</span>
        </button>
      </div>

      {/* Add Override Form with Visual Interactive Calendar */}
      {showAddForm && (
        <form onSubmit={handleAddOverride} className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
            <div>
              <span className="text-xs font-bold text-neutral-900 block">Configure Date Override</span>
              <span className="text-[11px] text-neutral-500">
                Pick a date from the calendar across any month or year
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {/* Left: Interactive Calendar */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 block">
                1. Select Date from Calendar
              </label>
              <InteractiveCalendar
                selectedDate={selectedCalendarDate}
                onSelectDate={setSelectedCalendarDate}
              />
              <div className="p-2 bg-white border border-neutral-200 rounded-xl text-center text-xs font-semibold text-neutral-800">
                Selected: {selectedCalendarDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </div>
            </div>

            {/* Right: Availability Settings */}
            <div className="space-y-3 bg-white p-4 border border-neutral-200 rounded-2xl">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 block">
                2. Set Availability Status
              </label>

              <div>
                <select
                  value={isAvailable ? 'custom' : 'unavailable'}
                  onChange={(e) => setIsAvailable(e.target.value === 'custom')}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden cursor-pointer"
                >
                  <option value="unavailable">🚫 Mark Unavailability (Block full day / Holiday)</option>
                  <option value="custom">✨ Add Additional Availability (Custom hours for this date)</option>
                </select>
              </div>

              {isAvailable && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-neutral-500 block mb-1">Start Time</label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs text-neutral-800"
                      />
                    </div>
                    <span className="text-neutral-400 text-xs mt-4">-</span>
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-neutral-500 block mb-1">End Time</label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs text-neutral-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
                >
                  Save Date Override
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* List of Overrides */}
      {overrides.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-neutral-200 rounded-xl">
          <Calendar className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
          <p className="text-xs font-bold text-neutral-700">No Date Overrides Configured</p>
          <p className="text-[11px] text-neutral-400 max-w-xs mx-auto mt-1">
            Add overrides to declare holidays, special working hours, or off-days without altering your regular weekly schedule.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100 border border-neutral-100 rounded-xl overflow-hidden">
          {overrides.map((override) => {
            const dateObj = new Date(override.date + 'T00:00:00');
            const formatted = dateObj.toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            });

            return (
              <div key={override.id} className="p-3.5 flex items-center justify-between hover:bg-neutral-50/50 transition">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    override.isAvailable ? 'bg-neutral-100 text-neutral-800' : 'bg-red-50 text-red-600'
                  }`}>
                    {override.isAvailable ? <Clock className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-neutral-900 block">{formatted}</span>
                      {override.isAvailable ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Additional Availability
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                          Unavailable
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-neutral-500">
                      {override.isAvailable
                        ? `Custom hours: ${override.ranges.map((r) => `${r.start} - ${r.end}`).join(', ')}`
                        : 'Blocked Out (Full day unavailable)'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteOverride(override.id)}
                  className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                  title="Remove override"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
