// ─── Edition ────────────────────────────────────────────────────────────────
export interface Edition {
  id: string;
  year: number;
  city: string;
  country: string;
  startDate: string; // ISO date string
  endDate: string;   // ISO date string
  description: string;
  coverImageUrl: string;
  openingCeremonyDate: string; // ISO datetime for countdown
}

// ─── Sport ──────────────────────────────────────────────────────────────────
// Every IEG team sport runs the same structure: a group stage followed by
// SFs + Final + 3rd-place playoff. Single-group sports (e.g., basketball,
// futsal) just have one group label.
export type SportFormat = 'group-knockout';

export interface Sport {
  id: string;
  name: string;
  icon: string; // emoji or lucide icon name
  format: SportFormat;
  active: boolean;
  editionId: string;
}

// ─── Section ────────────────────────────────────────────────────────────────
export interface Section {
  id: string;
  name: string;
  country: string;
  flagEmoji: string;
  logoUrl: string;
  sportIds: string[]; // sports this section participates in
  editionId: string;
}

// ─── Match ──────────────────────────────────────────────────────────────────
export type MatchStatus = 'upcoming' | 'live' | 'finished';

export interface ScoreSet {
  scoreA: number;
  scoreB: number;
}

// Controlled stage vocabulary. Group letters are free (Group A, Group B, …)
// so we type as string but the admin form constrains the choices.
//   - 'Group X' (any letter)
//   - 'SF'  semi-final
//   - 'F'   final
//   - '3rd' 3rd-place playoff
export type MatchStage = string;

export interface Match {
  id: string;
  editionId: string;
  sportId: string;
  teamAId: string;   // sectionId
  teamBId: string;   // sectionId (or 'BYE')
  status: MatchStatus;
  scoreA: number;
  scoreB: number;
  sets?: ScoreSet[];
  venue: string;
  datetime: string; // ISO datetime
  stage: MatchStage;
}

// ─── Standings ───────────────────────────────────────────────────────────────
export interface StandingRow {
  sectionId: string;
  points: number;
  breakdown: Record<string, number>; // sportId → points
  // Per-sport rows: final classification (1 = 1st …). Omitted while the sport
  // is still mid-way and the placement cannot yet be derived.
  placement?: number;
}

export interface Standings {
  id: string; // = editionId
  overall: StandingRow[];
  bySport: Record<string, StandingRow[]>; // sportId → rows
  updatedAt: string; // ISO
}

// ─── Audit Log ───────────────────────────────────────────────────────────────
export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  adminEmail: string;
  timestamp: string; // ISO
}
