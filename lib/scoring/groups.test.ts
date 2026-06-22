import { describe, it, expect } from 'vitest';
import { stageType, isGroupStage, getGroupLabels } from './groups';
import type { Match } from './_match-types';

const m = (stage: string): Match => ({
  id: stage, editionId: 'e', sportId: 's', teamAId: 'a', teamBId: 'b',
  status: 'finished', scoreA: 0, scoreB: 0, venue: '', datetime: '', stage,
});

describe('stageType', () => {
  it('parses all NEG stages', () => {
    expect(stageType('Group A')).toBe('group');
    expect(stageType('Group 4')).toBe('group');
    expect(stageType('PI')).toBe('PI');
    expect(stageType('QF')).toBe('QF');
    expect(stageType('SF')).toBe('SF');
    expect(stageType('F')).toBe('F');
    expect(stageType('3rd')).toBe('3rd');
    expect(stageType('nonsense')).toBe('unknown');
    expect(stageType(undefined)).toBe('unknown');
  });
});

describe('getGroupLabels', () => {
  it('returns sorted distinct group labels', () => {
    expect(getGroupLabels([m('Group 2'), m('Group 1'), m('Group 1'), m('SF')]))
      .toEqual(['Group 1', 'Group 2']);
  });
});

describe('isGroupStage', () => {
  it('true only for group stages', () => {
    expect(isGroupStage('Group 3')).toBe(true);
    expect(isGroupStage('QF')).toBe(false);
  });
});
