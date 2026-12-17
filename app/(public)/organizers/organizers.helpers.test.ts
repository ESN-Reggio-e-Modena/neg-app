import { describe, it, expect } from 'vitest';
import { initials } from './organizers.helpers';

describe('organizers.helpers', () => {
  it('initials: first letter of up to two words, uppercase; empty input gives no initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('grace hopper')).toBe('GH');
    expect(initials('Plato')).toBe('P');
    expect(initials('Ada  Lovelace King')).toBe('AL');
    expect(initials('   ')).toBe('');
  });
});
