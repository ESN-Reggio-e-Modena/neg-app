import type { Match, MatchStage } from './_match-types';
import type { StageType, GroupRow, SportScoringConfig } from './types';
import { DEFAULT_CONFIG } from './types';

export function stageType(stage: string | undefined): StageType {
  if (!stage) return 'unknown';
  const s = stage.trim();
  if (/^group\b/i.test(s)) return 'group';
  if (s === 'PI') return 'PI';
  if (s === 'QF') return 'QF';
  if (s === 'SF') return 'SF';
  if (s === 'F') return 'F';
  if (s === '3rd') return '3rd';
  return 'unknown';
}

export function isGroupStage(stage: string | undefined): boolean {
  return stageType(stage) === 'group';
}

export function groupLabel(stage: MatchStage): string {
  return stage.trim();
}

export function getGroupLabels(matches: Match[]): string[] {
  const labels = new Set<string>();
  for (const mm of matches) if (isGroupStage(mm.stage)) labels.add(groupLabel(mm.stage));
  return [...labels].sort();
}

function setsWon(mm: Match): { a: number; b: number } {
  if (!mm.sets || mm.sets.length === 0) return { a: 0, b: 0 };
  let a = 0, b = 0;
  for (const s of mm.sets) { if (s.scoreA > s.scoreB) a++; else if (s.scoreB > s.scoreA) b++; }
  return { a, b };
}

export function computeGroupStandings(
  matches: Match[],
  group: string,
  config: SportScoringConfig = DEFAULT_CONFIG,
): GroupRow[] {
  const rows = new Map<string, GroupRow>();
  const ensure = (id: string): GroupRow => {
    let r = rows.get(id);
    if (!r) {
      r = { sectionId: id, played: 0, won: 0, drawn: 0, lost: 0,
            scoreFor: 0, scoreAgainst: 0, setsFor: 0, setsAgainst: 0, points: 0 };
      rows.set(id, r);
    }
    return r;
  };

  for (const mm of matches) {
    if (!isGroupStage(mm.stage) || groupLabel(mm.stage) !== group) continue;
    if (mm.teamAId && mm.teamAId !== 'BYE') ensure(mm.teamAId);
    if (mm.teamBId && mm.teamBId !== 'BYE') ensure(mm.teamBId);
    if (mm.status !== 'finished') continue;
    if (!mm.teamAId || !mm.teamBId || mm.teamAId === 'BYE' || mm.teamBId === 'BYE') continue;

    const a = ensure(mm.teamAId);
    const b = ensure(mm.teamBId);
    a.played++; b.played++;

    const sets = setsWon(mm);
    a.setsFor += sets.a; a.setsAgainst += sets.b;
    b.setsFor += sets.b; b.setsAgainst += sets.a;
    a.scoreFor += mm.scoreA; a.scoreAgainst += mm.scoreB;
    b.scoreFor += mm.scoreB; b.scoreAgainst += mm.scoreA;

    // Decide result: set-based sports use sets won; others use score.
    let aWins: boolean, bWins: boolean;
    if (config.statType === 'sets') {
      aWins = sets.a > sets.b; bWins = sets.b > sets.a;
    } else {
      aWins = mm.scoreA > mm.scoreB; bWins = mm.scoreB > mm.scoreA;
    }

    if (aWins) { a.won++; a.points += config.win; b.lost++; }
    else if (bWins) { b.won++; b.points += config.win; a.lost++; }
    else if (config.draw !== null) { a.drawn++; b.drawn++; a.points += config.draw; b.points += config.draw; }
    // config.draw === null + equal: impossible per rules; ignore.
  }

  const setBased = config.statType === 'sets';
  return [...rows.values()].sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (setBased) {
      const sd = (y.setsFor - y.setsAgainst) - (x.setsFor - x.setsAgainst);
      if (sd !== 0) return sd;
    }
    const gd = (y.scoreFor - y.scoreAgainst) - (x.scoreFor - x.scoreAgainst);
    if (gd !== 0) return gd;
    if (y.scoreFor !== x.scoreFor) return y.scoreFor - x.scoreFor;
    return x.sectionId.localeCompare(y.sectionId);
  });
}
