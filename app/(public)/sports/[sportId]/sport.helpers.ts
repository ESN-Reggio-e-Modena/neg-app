import { stageType, matchOutcome, pointsFor } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import type { Match } from '@/types';

export type Tab = 'overview' | 'standings' | 'bracket' | 'rules';
export const TABS: { id: Tab; label: string }[] = [
  { id: 'overview',  label: 'Overview' },
  { id: 'standings', label: 'Group Standings' },
  { id: 'bracket',   label: 'Bracket' },
  { id: 'rules',     label: 'Rules' },
];

/** Sets-based sports decide by sets won; a match without set data falls back to its scores (as in derivePlacements). */
function outcomeFor(m: Match, statType: StatType) {
  const effective = statType === 'sets' && (m.sets?.length ?? 0) === 0 ? 'goals' : statType;
  return matchOutcome(m, effective);
}

export function buildPodium(sportId: string, matches: Match[], statType: StatType) {
  const sm = matches.filter((m) => m.sportId === sportId);
  const f  = sm.find((m) => stageType(m.stage) === 'F' && m.status === 'finished');
  if (!f || f.teamAId === 'BYE' || f.teamBId === 'BYE') return [];
  const fOutcome = outcomeFor(f, statType);
  if (!fOutcome.decided) return [];
  const winner   = fOutcome.aWon ? f.teamAId : f.teamBId;
  const runnerUp = fOutcome.aWon ? f.teamBId : f.teamAId;
  const podium = [
    { sectionId: winner,   placement: 1, points: pointsFor(1) },
    { sectionId: runnerUp, placement: 2, points: pointsFor(2) },
  ];
  const third = sm.find((m) => stageType(m.stage) === '3rd' && m.status === 'finished');
  if (third && third.teamAId !== 'BYE' && third.teamBId !== 'BYE') {
    const tOutcome = outcomeFor(third, statType);
    if (tOutcome.decided) {
      podium.push({ sectionId: tOutcome.aWon ? third.teamAId : third.teamBId, placement: 3, points: pointsFor(3) });
    }
  }
  return podium;
}

export function getRecentForm(matches: Match[], sectionId: string, group: string, statType: StatType, n = 5): ('W' | 'D' | 'L')[] {
  return matches
    .filter((m) =>
      stageType(m.stage) === 'group' &&
      m.stage.trim() === group &&
      m.status === 'finished' &&
      (m.teamAId === sectionId || m.teamBId === sectionId) &&
      m.teamAId !== 'BYE' && m.teamBId !== 'BYE'
    )
    .sort((a, b) => a.datetime.localeCompare(b.datetime))
    .slice(-n)
    .map((m) => {
      const isA = m.teamAId === sectionId;
      const outcome = outcomeFor(m, statType);
      const won  = isA ? outcome.aWon : outcome.bWon;
      const lost = isA ? outcome.bWon : outcome.aWon;
      return won ? 'W' : lost ? 'L' : 'D';
    });
}
