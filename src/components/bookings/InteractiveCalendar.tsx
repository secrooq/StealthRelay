'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

interface InteractiveCalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  minDate?: Date;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function InteractiveCalendar({
  selectedDate,
  onSelectDate,
  minDate = new Date()
}: InteractiveCalendarProps) {
  // Current view month & year (may differ from selectedDate when user navigates)
  const [viewYear, setViewYear] = useState<number>(() => selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => selectedDate.getMonth());
  const [showYearPicker, setShowYearPicker] = useState(false);

  // Years for quick dropdown (current year - 1 to current year + 5)
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 8 }, (_, i) => currentYear - 1 + i);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  // Compute days in month and starting day offset (Monday = 0, Sunday = 6)
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
  const startOffset = (firstDayIndex + 6) % 7; // Convert to Monday = 0

  // Days array
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const daysArray: (number | null)[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const dayNumber = i - startOffset + 1;
    if (dayNumber >= 1 && dayNumber <= daysInMonth) {
      daysArray.push(dayNumber);
    } else {
      daysArray.push(null);
    }
  }

  // Today check
  const today = new Date();
  const isToday = (dayNum: number) => {
    return (
      today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === dayNum
    );
  };

  // Selected date check
  const isSelected = (dayNum: number) => {
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === dayNum
    );
  };

  // Past check
  const isPast = (dayNum: number) => {
    if (!minDate) return false;
    const testDate = new Date(viewYear, viewMonth, dayNum, 23, 59, 59);
    const startOfMin = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate(), 0, 0, 0);
    return testDate < startOfMin;
  };

  const handleSelectDay = (dayNum: number) => {
    if (isPast(dayNum)) return;
    const newD = new Date(viewYear, viewMonth, dayNum);
    onSelectDate(newD);
  };

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-2xs select-none max-w-sm w-full mx-auto">
      {/* Month & Year Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <button
          type="button"
          onClick={prevMonth}
          className="p-1.5 rounded-lg text-neutral-600 hover:text-black hover:bg-neutral-100 transition cursor-pointer"
          title="Previous Month"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 font-bold text-xs text-neutral-900">
          <select
            value={viewMonth}
            onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
            className="appearance-none bg-neutral-50 hover:bg-neutral-100 font-bold px-2 py-1 rounded-lg border border-neutral-200 cursor-pointer focus:outline-hidden"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx}>{m}</option>
            ))}
          </select>

          <select
            value={viewYear}
            onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
            className="appearance-none bg-neutral-50 hover:bg-neutral-100 font-bold px-2 py-1 rounded-lg border border-neutral-200 cursor-pointer focus:outline-hidden"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={nextMonth}
          className="p-1.5 rounded-lg text-neutral-600 hover:text-black hover:bg-neutral-100 transition cursor-pointer"
          title="Next Month"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday Labels (M T W T F S S) */}
      <div className="grid grid-cols-7 text-center mb-1 text-[11px] font-bold text-neutral-400">
        {DAYS_OF_WEEK.map((d, i) => (
          <div key={i} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1 text-xs">
        {daysArray.map((dayNum, idx) => {
          if (dayNum === null) {
            return <div key={`empty-${idx}`} className="h-8 w-8" />;
          }

          const selected = isSelected(dayNum);
          const past = isPast(dayNum);
          const todayDate = isToday(dayNum);

          if (past) {
            return (
              <div
                key={`day-${dayNum}`}
                className="h-8 w-8 mx-auto flex items-center justify-center text-neutral-300 select-none cursor-not-allowed font-medium text-[11px]"
              >
                {dayNum}
              </div>
            );
          }

          return (
            <button
              key={`day-${dayNum}`}
              type="button"
              onClick={() => handleSelectDay(dayNum)}
              className={`h-8 w-8 mx-auto flex items-center justify-center rounded-xl font-semibold text-xs transition cursor-pointer ${
                selected
                  ? 'bg-[#111111] text-white shadow-xs font-bold scale-105'
                  : todayDate
                  ? 'bg-neutral-100 text-neutral-900 border border-neutral-300 font-bold hover:bg-neutral-200'
                  : 'text-neutral-800 hover:bg-neutral-100 hover:text-black'
              }`}
            >
              {dayNum}
            </button>
          );
        })}
      </div>
    </div>
  );
}
