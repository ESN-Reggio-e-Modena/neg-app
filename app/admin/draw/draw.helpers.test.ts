import { describe, it, expect } from 'vitest';
import { deriveDrawLayout } from './draw.helpers';
import type { Sport, Section } from '@/types';

function sport(overrides: Partial<Sport> = {}): Sport {
  return {
    id: 'sp-x',
    name: 'Test Sport',
    icon: '🏆',
    active: true,
    editionId: '2026',
    groups: ['Group 1', 'Group 2', 'Group 3'],
    scoring: { win: 3, draw: 1 },
    statType: 'goals',
    advancing: 8,
    ...overrides,
  };
}

function section(id: string, sportIds: string[] = ['sp-x']): Section {
  return {
    id,
    noId: id.toUpperCase(),
    name: `Section ${id}`,
    country: 'Italy',
    flagEmoji: '🇮🇹',
    logoUrl: '',
    sportIds,
    editionId: '2026',
  };
}

describe('deriveDrawLayout', () => {
  it('distributes sections evenly when the count divides', () => {
    const sections = Array.from({ length: 12 }, (_, i) => section(`s${i}`));
    const layout = deriveDrawLayout(sport(), sections);
    expect(Object.keys(layout.groups)).toEqual(['Group 1', 'Group 2', 'Group 3']);
    expect(layout.groups['Group 1']).toHaveLength(4);
    expect(layout.groups['Group 2']).toHaveLength(4);
    expect(layout.groups['Group 3']).toHaveLength(4);
  });

  it('spreads the remainder across the leading groups', () => {
    const sections = Array.from({ length: 13 }, (_, i) => section(`s${i}`));
    const layout = deriveDrawLayout(sport(), sections);
    expect(layout.groups['Group 1']).toHaveLength(5);
    expect(layout.groups['Group 2']).toHaveLength(4);
    expect(layout.groups['Group 3']).toHaveLength(4);
  });

  it('produces unique opaque slot ids of the form slot-G-N', () => {
    const sections = Array.from({ length: 7 }, (_, i) => section(`s${i}`));
    const layout = deriveDrawLayout(sport(), sections);
    const ids = Object.values(layout.groups).flat();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('slot-1-1');
    expect(ids).toContain('slot-2-1');
    expect(ids.every((id) => /^slot-\d+-\d+$/.test(id))).toBe(true);
  });

  it('only counts sections assigned to this sport', () => {
    const sections = [
      section('a'),
      section('b'),
      section('other-sport', ['sp-other']),
    ];
    const layout = deriveDrawLayout(sport({ groups: ['A', 'B'] }), sections);
    expect(layout.groups.A).toHaveLength(1);
    expect(layout.groups.B).toHaveLength(1);
  });

  it('handles fewer sections than groups without crashing', () => {
    const layout = deriveDrawLayout(sport(), [section('only')]);
    const sizes = Object.values(layout.groups).map((g) => g.length);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('handles zero sections', () => {
    const layout = deriveDrawLayout(sport(), []);
    expect(Object.values(layout.groups).every((g) => g.length === 0)).toBe(true);
  });
});
