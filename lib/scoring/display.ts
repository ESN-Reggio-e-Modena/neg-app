import type { Match } from './_match-types';
import type { StatType } from './types';
import type { GroupRow } from './types';
import { setsWon } from './sets';

export function matchOutcome(match: Match, statType: StatType) {
  if (statType === 'sets') {
    const w = setsWon(match.sets ?? []);
    return { aDisplay: w.a, bDisplay: w.b, aWon: w.a > w.b, bWon: w.b > w.a,
             decided: match.status === 'finished' && w.a !== w.b };
  }
  return { aDisplay: match.scoreA, bDisplay: match.scoreB,
           aWon: match.scoreA > match.scoreB, bWon: match.scoreB > match.scoreA,
           decided: match.status === 'finished' && match.scoreA !== match.scoreB };
}

export function groupColumns(statType: StatType): { diffLabel: string; forLabel: string; footer: string } {
  if (statType === 'sets') return {
    diffLabel: '±Sets', forLabel: 'SW',
    footer: 'P = Played · ±Sets = Set difference · SW = Sets won · Tiebreakers: points · set difference · point ratio',
  };
  if (statType === 'points') return {
    diffLabel: '+/−', forLabel: 'PF',
    footer: 'P = Played · +/− = Point difference · PF = Points scored · Tiebreakers: points · point difference · points scored',
  };
  return {
    diffLabel: '+/−', forLabel: 'GF',
    footer: 'P = Played · +/− = Goal difference · GF = Goals scored · Tiebreakers: points · goal difference · goals scored',
  };
}

export function groupDiffAndFor(row: GroupRow, statType: StatType): { diff: number; forValue: number } {
  if (statType === 'sets') return { diff: row.setsFor - row.setsAgainst, forValue: row.setsFor };
  return { diff: row.scoreFor - row.scoreAgainst, forValue: row.scoreFor };
}
