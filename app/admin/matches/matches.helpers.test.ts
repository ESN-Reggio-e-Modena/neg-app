import { describe, it, expect } from 'vitest';
import { formatDatetime } from './matches.helpers';

describe('formatDatetime', () => {
  it('formats a known ISO datetime into the exact admin display string', () => {
    expect(formatDatetime('2026-05-29T14:20')).toBe('29 May, 14:20');
    expect(formatDatetime('')).toBe('—');
  });

  it('returns the raw string for unparseable input', () => {
    expect(formatDatetime('not-a-date')).toBe('not-a-date');
  });
});
