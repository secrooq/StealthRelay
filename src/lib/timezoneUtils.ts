export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Zurich',
  'Asia/Dubai',
  'Asia/Dhaka',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export function getUtcOffsetLabel(timeZone: string): string {
  try {
    if (timeZone === 'UTC') return 'UTC+0';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    // Convert "GMT+6" or "GMT-5" or "GMT" -> "UTC+6" / "UTC-5" / "UTC+0"
    if (tzPart === 'GMT' || tzPart === 'UTC') return 'UTC+0';
    return tzPart.replace('GMT', 'UTC');
  } catch {
    return 'UTC';
  }
}

export function formatTimeZoneWithOffset(timeZone: string): string {
  const offset = getUtcOffsetLabel(timeZone);
  return `${timeZone} (${offset})`;
}
