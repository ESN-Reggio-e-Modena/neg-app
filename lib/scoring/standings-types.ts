import type { StatType } from './types';

// Structural inputs the pure standings assembler needs. The app's @/types
// Sport/Section are supersets, so app callers pass their own objects.
export interface SportInput {
  id: string;
  groups?: string[];
  scoring?: { win: number; draw: number | null };
  statType?: StatType;
}

export interface SectionInput {
  id: string;
  sportIds: string[];
  noId?: string;
  name?: string;
}

export interface StandingRow {
  sectionId: string;
  points: number;
  breakdown: Record<string, number>;
  placement?: number;
}

export interface StandingsResult {
  overall: StandingRow[];
  bySport: Record<string, StandingRow[]>;
  updatedAt: string;
}
