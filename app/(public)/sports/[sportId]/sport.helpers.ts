import { stageType, matchOutcome, pointsFor } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import { MONTHS_SHORT } from '@/components/public/_time';
import type { Match } from '@/types';

export type Tab = 'overview' | 'standings' | 'bracket' | 'rules';
export const TABS: { id: Tab; label: string }[] = [
  { id: 'overview',  label: 'Overview' },
  { id: 'standings', label: 'Group Standings' },
  { id: 'bracket',   label: 'Bracket' },
  { id: 'rules',     label: 'Rules' },
];

// All sports use the unified NEG rulebook; falls back to today's baked PDF path
export function getSportRulesPdf(editionOverride?: { rulesUrl?: string } | null): string {
  return editionOverride?.rulesUrl || '/rules/NEG 2026 Rulebook.pdf';
}

export function getSportRulesLabel(editionOverride?: { rulesLabel?: string } | null): string {
  return editionOverride?.rulesLabel || 'NEG 2026 Rulebook';
}

export function fmtTime(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return '';
  const month = MONTHS_SHORT[Number(m[2]) - 1].toUpperCase();
  const day   = String(Number(m[3])).padStart(2, '0');
  const hhmm  = m[4] && m[5] ? ` · ${m[4]}:${m[5]}` : '';
  return `${day} ${month}${hhmm}`;
}

export function buildPodium(sportId: string, matches: Match[], statType: StatType) {
  const sm = matches.filter((m) => m.sportId === sportId);
  const f  = sm.find((m) => stageType(m.stage) === 'F' && m.status === 'finished');
  if (!f || f.teamAId === 'BYE' || f.teamBId === 'BYE') return [];
  const fOutcome = matchOutcome(f, statType);
  if (!fOutcome.decided) return [];
  const winner   = fOutcome.aWon ? f.teamAId : f.teamBId;
  const runnerUp = fOutcome.aWon ? f.teamBId : f.teamAId;
  const podium = [
    { sectionId: winner,   placement: 1, points: pointsFor(1) },
    { sectionId: runnerUp, placement: 2, points: pointsFor(2) },
  ];
  const third = sm.find((m) => stageType(m.stage) === '3rd' && m.status === 'finished');
  if (third && third.teamAId !== 'BYE' && third.teamBId !== 'BYE') {
    const tOutcome = matchOutcome(third, statType);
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
      const outcome = matchOutcome(m, statType);
      const won  = isA ? outcome.aWon : outcome.bWon;
      const lost = isA ? outcome.bWon : outcome.aWon;
      return won ? 'W' : lost ? 'L' : 'D';
    });
}
