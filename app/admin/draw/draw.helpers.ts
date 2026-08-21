import type { Sport, Section } from '@/types';

// Slot layout for one sport's group draw, derived entirely from edition data
// (the sport doc's `groups` labels + which sections are assigned to it).
export interface DrawLayout {
  groups: Record<string, string[]>; // group label → slot ids ('slot-2-3')
  total: number; // slots across all groups
}

// Balanced distribution: every group gets floor(n/groups) seats, and the
// first (n mod groups) groups get one extra. Slot ids are opaque but stable:
// `slot-<groupNumber>-<seatNumber>`, 1-based.
export function deriveDrawLayout(sport: Sport, sections: Section[]): DrawLayout {
  const eligible = sections.filter((s) => s.sportIds.includes(sport.id));
  const nGroups = Math.max(1, sport.groups.length);
  const base = Math.floor(eligible.length / nGroups);
  const remainder = eligible.length % nGroups;

  const groups: Record<string, string[]> = {};
  sport.groups.forEach((label, gi) => {
    const count = base + (gi < remainder ? 1 : 0);
    groups[label] = Array.from({ length: count }, (_, pos) => `slot-${gi + 1}-${pos + 1}`);
  });

  return { groups, total: eligible.length };
}
