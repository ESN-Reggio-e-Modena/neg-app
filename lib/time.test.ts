import { describe, it, expect } from 'vitest';
import {
  parseTime,
  parseDateKey,
  weekdayIndex,
  formatDayShort,
  formatDateRange,
  formatDateRangeMono,
  fmtTime,
  getTimeLeft,
  pad2,
} from './time';

describe('parseTime', () => {
  it('extracts HH:MM from an ISO datetime', () => {
    expect(parseTime('2026-07-15T18:30')).toBe('18:30');
    expect(parseTime('2026-07-15T09:05:00')).toBe('09:05');
  });
  it('returns empty string for date-only input', () => {
    expect(parseTime('2026-07-15')).toBe('');
  });
});

describe('parseDateKey', () => {
  it('returns the YYYY-MM-DD prefix', () => {
    expect(parseDateKey('2026-07-15T18:30')).toBe('2026-07-15');
  });
  it('passes through unparseable input', () => {
    expect(parseDateKey('whenever')).toBe('whenever');
  });
});

describe('weekdayIndex', () => {
  it('is deterministic regardless of local timezone', () => {
    // 2026-07-15 is a Wednesday
    expect(weekdayIndex('2026-07-15')).toBe(3);
    expect(weekdayIndex('2026-07-19')).toBe(0);
    expect(weekdayIndex('2026-07-18T23:59')).toBe(6);
  });
  it('falls back to 0 for invalid input', () => {
    expect(weekdayIndex('nope')).toBe(0);
  });
});

describe('formatDayShort', () => {
  it('formats as "D MMM" uppercased', () => {
    expect(formatDayShort('2026-07-05T10:00')).toBe('5 JUL');
  });
  it('passes through invalid input', () => {
    expect(formatDayShort('nope')).toBe('nope');
  });
});

describe('formatDateRange', () => {
  it('same month and year', () => {
    expect(formatDateRange('2026-07-15', '2026-07-20')).toBe('15–20 July 2026');
  });
  it('same year, different months', () => {
    expect(formatDateRange('2026-06-28', '2026-07-02')).toBe('28 Jun – 2 Jul 2026');
  });
  it('crossing years includes both years', () => {
    expect(formatDateRange('2025-12-30', '2026-01-03')).toBe('30 Dec 2025 – 3 Jan 2026');
  });
  it('empty on invalid input', () => {
    expect(formatDateRange('bad', '2026-07-20')).toBe('');
  });
});

describe('formatDateRangeMono', () => {
  it('zero-pads days and uses an em dash', () => {
    expect(formatDateRangeMono('2026-07-05', '2026-07-09')).toBe('05 — 09 JUL 2026');
  });
  it('different months', () => {
    expect(formatDateRangeMono('2026-06-28', '2026-07-02')).toBe('28 JUN — 02 JUL 2026');
  });
});

describe('fmtTime', () => {
  it('formats datetime as "DD MON · HH:MM"', () => {
    expect(fmtTime('2026-07-15T18:30')).toBe('15 JUL · 18:30');
  });
  it('omits the time part when absent', () => {
    expect(fmtTime('2026-07-15')).toBe('15 JUL');
  });
  it('empty string on unparseable input', () => {
    expect(fmtTime('whenever')).toBe('');
  });
});

describe('getTimeLeft', () => {
  const target = '2026-07-15T12:00:00Z';
  const now = Date.parse('2026-07-13T11:30:00Z'); // 2d 0h 30m 0s before
  it('breaks the remaining time into parts', () => {
    expect(getTimeLeft(target, now)).toEqual({
      days: 2, hours: 0, minutes: 30, seconds: 0,
      total: Date.parse(target) - now,
    });
  });
  it('clamps to zero once the deadline passed', () => {
    const after = Date.parse('2026-07-16T00:00:00Z');
    expect(getTimeLeft(target, after)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 });
  });
  it('renders zeros pre-mount (nowMs=0)', () => {
    expect(getTimeLeft(target, 0)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 });
  });
});

describe('pad2', () => {
  it('pads single digits', () => {
    expect(pad2(7)).toBe('07');
    expect(pad2(42)).toBe('42');
  });
});
