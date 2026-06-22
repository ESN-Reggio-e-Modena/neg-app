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
  pointsTable?: Record<number, number>;
  // Short promotional tagline shown on the edition landing page
  tagline?: string;
  // Competition venues; components fall back to hardcoded values when absent
  venues?: { name: string; address: string; mapUrl?: string }[];
  // Event organizers with optional photo and contact
  organizers?: { name: string; role: string; photoUrl?: string; email?: string }[];
  // Sponsors and institutional partners
  partners?: { name: string; logoUrl?: string; url?: string }[];
  // URL of the official rules PDF served from /public/rules/
  rulesUrl?: string;
  // Display label for the rules PDF download link
  rulesLabel?: string;
}

// ─── Sport ──────────────────────────────────────────────────────────────────
export type StatType = 'goals' | 'points' | 'sets';

export interface Sport {
  id: string;
  name: string;
  icon: string;
  active: boolean;
  editionId: string;
  groups: string[];                 // group labels, any count (e.g. ['Group 1','Group 2'])
  scoring: { win: number; draw: number | null }; // draw:null => draws impossible
  statType: StatType;               // goals (futsal) | points (basket) | sets (volley/beach)
  advancing: number;                // teams advancing from group phase to playoffs
}

// ─── Section ────────────────────────────────────────────────────────────────
export interface Section {
  id: string;
  noId: string;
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
