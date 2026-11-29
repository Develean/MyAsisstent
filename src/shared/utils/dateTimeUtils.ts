/**
 * dateTimeUtils.ts
 * Unified UTC ISO 8601 storage and IANA timezone utilities for MyAsisten.
 */

export const DEFAULT_TIMEZONE = 'Asia/Jakarta';

/**
 * Returns the resolved device IANA timezone, defaulting to Asia/Jakarta.
 */
export const getUserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

/**
 * Returns current timestamp as UTC ISO 8601 string (e.g. "2026-11-16T15:00:00.000Z").
 */
export const nowUtcIso = (): string => {
  return new Date().toISOString();
};

/**
 * Converts a UTC ISO string to Date object safely.
 */
export const parseUtcIso = (isoString: string): Date => {
  return new Date(isoString);
};

/**
 * Converts a UTC timestamp to formatted HH:mm time string in the target IANA timezone.
 */
export const toLocalTimeString = (
  utcIso: string,
  timeZone: string = getUserTimezone()
): string => {
  const date = new Date(utcIso);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return formatter.format(date);
};

/**
 * Converts a UTC timestamp to formatted YYYY-MM-DD date string in the target IANA timezone.
 */
export const toLocalDateString = (
  utcIso: string,
  timeZone: string = getUserTimezone()
): string => {
  const date = new Date(utcIso);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
};

/**
 * Converts local date (YYYY-MM-DD) and time (HH:mm) in a given IANA timezone into a UTC ISO string.
 */
export const formatToUtcIso = (
  dateStr: string,
  timeStr: string,
  timeZone: string = getUserTimezone()
): string => {
  // Construct a temporary ISO string assuming local time and use Intl to determine offset
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Simple and robust offset calculator using Date and Intl
  const targetDate = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  
  // Format targetDate in the given timezone to find the timezone offset diff
  const invDate = new Date(
    targetDate.toLocaleString('en-US', { timeZone: 'UTC' })
  );
  const localDate = new Date(
    targetDate.toLocaleString('en-US', { timeZone })
  );
  const diffMinutes = Math.round((localDate.getTime() - invDate.getTime()) / 60000);

  // Subtract the local offset to arrive at exact UTC time
  const exactUtc = new Date(targetDate.getTime() - diffMinutes * 60000);
  return exactUtc.toISOString();
};

/**
 * Checks if a given UTC ISO timestamp falls within late-night / sleep hours (22:00 to 06:00 local time).
 */
export const isLateNightHour = (
  utcIso: string,
  timeZone: string = getUserTimezone()
): boolean => {
  const timeStr = toLocalTimeString(utcIso, timeZone);
  const [hour] = timeStr.split(':').map(Number);
  // Late night is hour >= 22 (22:00 - 23:59) or hour < 6 (00:00 - 05:59)
  return hour >= 22 || hour < 6;
};

