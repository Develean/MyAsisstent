import { describe, it, expect } from 'bun:test';
import {
  nowUtcIso,
  toLocalTimeString,
  toLocalDateString,
  isLateNightHour,
  parseUtcIso,
  formatToUtcIso,
  getUserTimezone,
} from '../dateTimeUtils';

describe('dateTimeUtils', () => {
  it('generates valid UTC ISO 8601 timestamp string ending with Z', () => {
    const utcNow = nowUtcIso();
    expect(typeof utcNow).toBe('string');
    expect(utcNow.endsWith('Z')).toBe(true);
    expect(new Date(utcNow).toISOString()).toBe(utcNow);
  });

  it('correctly converts UTC to local time string based on IANA timezone', () => {
    // 2026-11-16T15:00:00.000Z in UTC is 22:00 in Asia/Jakarta (UTC+7)
    const utcTime = '2026-11-16T15:00:00.000Z';
    const wibTime = toLocalTimeString(utcTime, 'Asia/Jakarta');
    expect(wibTime).toBe('22:00');

    // In Asia/Makassar (WITA, UTC+8) it is 23:00
    const witaTime = toLocalTimeString(utcTime, 'Asia/Makassar');
    expect(witaTime).toBe('23:00');

    // In Asia/Jayapura (WIT, UTC+9) it is 00:00 next day
    const witTime = toLocalTimeString(utcTime, 'Asia/Jayapura');
    expect(witTime).toBe('00:00');
  });

  it('correctly detects late-night hours between 22:00 and 06:00 in student timezone', () => {
    // 15:30 UTC -> 22:30 in Asia/Jakarta (Late night!)
    const lateNightWib = '2026-11-16T15:30:00.000Z';
    expect(isLateNightHour(lateNightWib, 'Asia/Jakarta')).toBe(true);

    // 21:00 UTC -> 04:00 in Asia/Jakarta (Early morning / Late night!)
    const earlyMorningWib = '2026-11-16T21:00:00.000Z';
    expect(isLateNightHour(earlyMorningWib, 'Asia/Jakarta')).toBe(true);

    // 07:00 UTC -> 14:00 in Asia/Jakarta (Afternoon - NOT late night)
    const afternoonWib = '2026-11-16T07:00:00.000Z';
    expect(isLateNightHour(afternoonWib, 'Asia/Jakarta')).toBe(false);
  });

  it('formats dates and handles timezone resolution with default fallback', () => {
    const tz = getUserTimezone();
    expect(typeof tz).toBe('string');
    expect(tz.length).toBeGreaterThan(0);

    const utcIso = formatToUtcIso('2026-11-16', '14:30', 'Asia/Jakarta');
    // 14:30 WIB is 07:30 UTC
    expect(utcIso).toBe('2026-11-16T07:30:00.000Z');
  });
});

