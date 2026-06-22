import { describe, it, expect } from 'vitest';
import { makeNoId } from './noId';

describe('makeNoId', () => {
  it('groups numbered siblings + unnumbered base', () => {
    expect(makeNoId('ESN Roma ASE 1')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Roma ASE 2')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Roma ASE')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Napoli 1')).toBe('no-esn-napoli');
    expect(makeNoId('ESN MoRe')).toBe('no-esn-more');
  });
});
