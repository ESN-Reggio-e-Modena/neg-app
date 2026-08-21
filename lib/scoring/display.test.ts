import { describe, it, expect } from 'vitest';
import { matchOutcome, groupColumns, groupDiffAndFor } from './display';
import type { Match } from './_match-types';
import type { GroupRow } from './types';

const base = { id:'m', editionId:'e', sportId:'s', teamAId:'a', teamBId:'b', venue:'', datetime:'', stage:'F' } as const;

describe('matchOutcome', () => {
  it('goals: by score', () => {
    const m: Match = { ...base, status:'finished', scoreA:3, scoreB:1 };
    expect(matchOutcome(m, 'goals')).toEqual({ aDisplay:3, bDisplay:1, aWon:true, bWon:false, decided:true });
  });
  it('sets: displays + winner by sets won, not points', () => {
    // Use a clear 3-set: A wins set1, B wins set2 & set3 -> B wins 2-1 though A has more points
    const m2: Match = { ...base, status:'finished', scoreA:71, scoreB:55,
      sets:[{scoreA:25,scoreB:5},{scoreA:23,scoreB:25},{scoreA:23,scoreB:25}] };
    expect(matchOutcome(m2,'sets')).toEqual({ aDisplay:1, bDisplay:2, aWon:false, bWon:true, decided:true });
  });
  it('not decided when unfinished', () => {
    const m: Match = { ...base, status:'upcoming', scoreA:0, scoreB:0 };
    expect(matchOutcome(m,'goals').decided).toBe(false);
  });
});

describe('groupColumns / groupDiffAndFor', () => {
  it('sets labels + set diff', () => {
    expect(groupColumns('sets').forLabel).toBe('SW');
    expect(groupDiffAndFor({ setsFor:6, setsAgainst:2, scoreFor:100, scoreAgainst:80, points:0 } as GroupRow, 'sets'))
      .toEqual({ diff:4, forValue:6 });
  });
  it('goals labels + score diff', () => {
    expect(groupColumns('goals').forLabel).toBe('GF');
    expect(groupDiffAndFor({ setsFor:0, setsAgainst:0, scoreFor:10, scoreAgainst:4, points:0 } as GroupRow, 'goals'))
      .toEqual({ diff:6, forValue:10 });
  });
});
