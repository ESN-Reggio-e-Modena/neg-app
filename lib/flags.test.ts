import { describe, it, expect } from 'vitest';
import { emojiToIso } from './flags';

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
