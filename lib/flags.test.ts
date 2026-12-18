import { describe, it, expect } from 'vitest';
import { emojiToIso, flagLabel } from './flags';

describe('emojiToIso', () => {
  it('converts a flag emoji pair to lowercase ISO code', () => {
    expect(emojiToIso('🇵🇹')).toBe('pt');
    expect(emojiToIso('🇮🇹')).toBe('it');
    expect(emojiToIso('🇿🇦')).toBe('za');
  });
  it('returns null for non-flag input', () => {
    expect(emojiToIso('🏳️')).toBeNull();      // single codepoint + variation selector
    expect(emojiToIso('hello')).toBeNull();
    expect(emojiToIso('')).toBeNull();
    expect(emojiToIso(undefined)).toBeNull();
    expect(emojiToIso(null)).toBeNull();
  });
});

describe('flagLabel', () => {
  it('uses country, then name, then a generic label (never an empty accessible name)', () => {
    expect(flagLabel({ country: 'Italy', name: 'ESN Example' })).toBe('Italy');
    expect(flagLabel({ country: '  ', name: 'ESN Example' })).toBe('ESN Example');
    expect(flagLabel({ country: '', name: '  ' })).toBe('Flag');
    expect(flagLabel(null)).toBe('Flag');
    expect(flagLabel(undefined)).toBe('Flag');
  });
});
