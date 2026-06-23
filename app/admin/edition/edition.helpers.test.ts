import { describe, it, expect } from 'vitest';
import { parseJsonArray } from './edition.helpers';

describe('parseJsonArray', () => {
  it('parses a JSON array', () => { expect(parseJsonArray('[1,2]')).toEqual([1, 2]); });
  it('returns null on invalid JSON', () => { expect(parseJsonArray('{not json')).toBeNull(); });
  it('returns null when JSON is not an array', () => { expect(parseJsonArray('{"a":1}')).toBeNull(); });
});
