import type { ScoreSet } from './_match-types';

export function setsToTotals(sets: ScoreSet[]): { scoreA: number; scoreB: number } {
  let scoreA = 0, scoreB = 0;
  for (const s of sets) { scoreA += s.scoreA; scoreB += s.scoreB; }
  return { scoreA, scoreB };
}

export function setsWon(sets: ScoreSet[]): { a: number; b: number } {
  let a = 0, b = 0;
  for (const s of sets) { if (s.scoreA > s.scoreB) a++; else if (s.scoreB > s.scoreA) b++; }
  return { a, b };
}
