// Minimal structural types the pure engine needs, so it has zero app/build coupling.
export type MatchStatus = 'upcoming' | 'live' | 'finished';
export type MatchStage = string;
export interface ScoreSet { scoreA: number; scoreB: number }
export interface Match {
  id: string; editionId: string; sportId: string;
  teamAId: string; teamBId: string; status: MatchStatus;
  scoreA: number; scoreB: number; sets?: ScoreSet[];
  venue: string; datetime: string; stage: MatchStage;
}
