import { describe, it, expect } from 'vitest';
import { computeDayLabel } from './helpers';

describe('computeDayLabel', () => {
  it('returns "Matches" for an empty event list', () => {
    expect(computeDayLabel([])).toBe('Matches');
  });

  it('returns "Group Stage" when all stages start with "group"', () => {
    const events = [
      { stage: 'Group A' },
      { stage: 'Group B' },
    ] as Parameters<typeof computeDayLabel>[0];
    expect(computeDayLabel(events)).toBe('Group Stage');
  });

  it('combines multiple stage types with " · "', () => {
    const events = [
      { stage: 'SF' },
      { stage: 'F' },
      { stage: '3rd' },
    ] as Parameters<typeof computeDayLabel>[0];
    expect(computeDayLabel(events)).toBe('Semi-finals · Finals · 3rd Place');
  });
});
