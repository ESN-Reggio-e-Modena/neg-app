import type { Match, MatchStage } from './_match-types';
import type { StageType } from './types';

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
