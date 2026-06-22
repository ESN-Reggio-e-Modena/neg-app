import { describe, it, expect } from 'vitest';
import { pointsFor, awardPointsForSport } from './points';

describe('pointsFor', () => {
  it('matches the seed table and returns 0 beyond it', () => {
    expect(pointsFor(1)).toBe(9);
    expect(pointsFor(6)).toBe(1);
    expect(pointsFor(7)).toBe(0);
    expect(pointsFor(undefined)).toBe(0);
  });
  it('honours a custom table', () => {
    expect(pointsFor(1, { 1: 25, 2: 18 })).toBe(25);
  });
});

describe('awardPointsForSport', () => {
  it('no cascade: 6 distinct sections', () => {
    const placements = new Map([['a',1],['b',2],['c',3],['d',4],['e',5],['f',5]]);
    const pts = awardPointsForSport(placements);
    expect([...pts.values()].sort((x,y)=>y-x)).toEqual([9,6,4,3,2,2]);
  });
  it('cascade: same NO at 1st and 2nd promotes the next NO', () => {
    // Roma ASE 1 = 1st, Roma ASE 2 = 2nd, Verona = 3rd -> Verona gets 2nd-slot (6), not 4.
    const placements = new Map([['romaASE1',1],['romaASE2',2],['verona',3]]);
    const noId = (id: string) => id.startsWith('roma') ? 'roma' : id;
    const pts = awardPointsForSport(placements, noId);
    expect(pts.get('romaASE1')).toBe(9);
    expect(pts.get('verona')).toBe(6);
    expect(pts.has('romaASE2')).toBe(false); // filtered: not the best Roma team
  });
});
