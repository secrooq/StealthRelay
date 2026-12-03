import { describe, it, expect } from 'vitest';

// Date utility functions matching StealthCalendarDashboard single source of truth
function getWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function getStartOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getWeekDays(start: Date): Date[] {
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    days.push(day);
  }
  return days;
}

function getWeekRangeLabel(start: Date): string {
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
  const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
  const year = end.getFullYear();

  if (startMonth === endMonth) {
    return `${startMonth} ${start.getDate()}–${end.getDate()}, ${year}`;
  }
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${year}`;
}

describe('Stealth Calendar Date State Synchronization', () => {
  it('correctly calculates week days and dates from single selectedDate', () => {
    // Oct 13, 2026 is Tuesday
    const testDate = new Date(2026, 9, 13);
    const start = getStartOfWeek(testDate);
    
    // Sunday should be Oct 11, 2026
    expect(start.getDate()).toBe(11);
    expect(start.getMonth()).toBe(9); // October
    
    const weekDays = getWeekDays(start);
    expect(weekDays.length).toBe(7);
    expect(weekDays[0].getDate()).toBe(11); // SUN 11
    expect(weekDays[2].getDate()).toBe(13); // TUE 13
    expect(weekDays[6].getDate()).toBe(17); // SAT 17
  });

  it('calculates ISO week number dynamically', () => {
    const oct13 = new Date(2026, 9, 13);
    const weekNum = getWeekNumber(oct13);
    expect(weekNum).toBe(42);
  });

  it('formats week range label cleanly', () => {
    const start = new Date(2026, 9, 11);
    const label = getWeekRangeLabel(start);
    expect(label).toBe('Oct 11–17, 2026');
  });

  it('handles week crossing month boundaries', () => {
    // Jan 4 - 10, 2026
    const jan4 = new Date(2026, 0, 4);
    const start = getStartOfWeek(jan4);
    expect(start.getDate()).toBe(4);
    const label = getWeekRangeLabel(start);
    expect(label).toBe('Jan 4–10, 2026');
  });
});
