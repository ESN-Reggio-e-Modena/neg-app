// Pure engine types. No Firebase/Next imports.

export type StatType = 'goals' | 'points' | 'sets';

export interface SportScoringConfig {
  win: number;
  draw: number | null; // null => draws impossible (volley/beach)
  statType: StatType;
}

export const DEFAULT_CONFIG: SportScoringConfig = { win: 3, draw: 1, statType: 'goals' };

// placement (1-based) -> overall NEG points. Admin-editable; default values are the seed.
export type PointsTable = Record<number, number>;
export const DEFAULT_POINTS_TABLE: PointsTable = { 1: 9, 2: 6, 3: 4, 4: 3, 5: 2, 6: 1 };

// Standard group-stage match points (win / draw / loss).
export const GROUP_MATCH_POINTS = { win: 3, draw: 1, loss: 0 } as const;

export interface GroupRow {
  sectionId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;     // goals or points scored (raw)
  scoreAgainst: number;
  setsFor: number;      // sets won (set-based sports; 0 otherwise)
  setsAgainst: number;
  points: number;       // group match points (win/draw/loss)
}

export type StageType = 'group' | 'PI' | 'QF' | 'SF' | 'F' | '3rd' | 'unknown';
