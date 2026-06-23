import type { StatType, ScoreSet } from '@/types';

export interface ScheduleEvent {
  time: string;
  sportId: string;
  sportName: string;
  sportIcon: string;
  stage: string;
  venue: string;
  teamAId: string;
  teamBId: string;
  scoreA: number;
  scoreB: number;
  status: string;
  statType?: StatType;
  sets?: ScoreSet[];
}

export function computeDayLabel(events: ScheduleEvent[]): string {
  const stages = events.map((e) => e.stage);
  const hasGroup = stages.some((s) => s.toLowerCase().startsWith('group'));
  const hasSF = stages.includes('SF');
  const hasFinal = stages.some((s) => s === 'F' || s.toLowerCase() === 'final');
  const has3rd = stages.includes('3rd');
  const parts: string[] = [];
  if (hasGroup) parts.push('Group Stage');
  if (hasSF) parts.push('Semi-finals');
  if (hasFinal) parts.push('Finals');
  if (has3rd) parts.push('3rd Place');
  return parts.join(' · ') || 'Matches';
}
