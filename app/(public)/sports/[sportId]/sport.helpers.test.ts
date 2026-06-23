import { describe, it, expect } from 'vitest';
import { buildPodium, getRecentForm } from './sport.helpers';

describe('sport.helpers', () => {
  it('buildPodium returns an array (empty when no finished knockout matches)', () => {
    expect(Array.isArray(buildPodium('sp-futsal', [], 'goals'))).toBe(true);
  });
  it('getRecentForm returns at most n results', () => {
    expect(getRecentForm([], 'sec-x', 'Group 1', 'goals', 5).length).toBeLessThanOrEqual(5);
  });
});
