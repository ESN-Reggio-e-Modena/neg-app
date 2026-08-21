import { describe, it, expect } from 'vitest';
import { KNOCKOUT_STAGES } from './matches.helpers';
import { formatDatetime } from '@/lib/time';

describe('KNOCKOUT_STAGES', () => {
  it('is the fixed knockout vocabulary', () => {
    expect(KNOCKOUT_STAGES).toEqual(['PI', 'QF', 'SF', 'F', '3rd']);
  });
});

describe('formatDatetime', () => {
  it('formats a known datetime-local value into the admin display string', () => {
    expect(formatDatetime('2026-05-29T14:20')).toBe('29 May, 14:20');
    expect(formatDatetime('')).toBe('—');
  });

  it('returns the raw string for unparseable input', () => {
    expect(formatDatetime('not-a-date')).toBe('not-a-date');
  });
});
