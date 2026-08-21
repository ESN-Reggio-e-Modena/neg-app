import { describe, it, expect } from 'vitest';
import { toStrMap } from './sports.helpers';

describe('toStrMap', () => {
  it('stringifies keys and values', () => {
    expect(toStrMap({ 1: 9, 2: 6 })).toEqual({ '1': '9', '2': '6' });
  });
  it('handles an empty table', () => {
    expect(toStrMap({})).toEqual({});
  });
});
