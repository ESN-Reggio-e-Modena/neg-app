import { describe, it, expect } from 'vitest';
import { nextFocusIndex } from './modal.helpers';

describe('nextFocusIndex', () => {
  it('zero elementi: -1 (nessun errore)', () => {
    expect(nextFocusIndex(0, 0, false)).toBe(-1);
    expect(nextFocusIndex(-1, 0, true)).toBe(-1);
  });
  it('avanti dall\'ultimo torna al primo', () => expect(nextFocusIndex(2, 3, false)).toBe(0));
  it('indietro dal primo va all\'ultimo', () => expect(nextFocusIndex(0, 3, true)).toBe(2));
  it('si muove di uno nel mezzo', () => {
    expect(nextFocusIndex(1, 3, false)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
  });
  it('focus fuori dalla finestra (-1): avanti = 0, indietro = count-1', () => {
    expect(nextFocusIndex(-1, 4, false)).toBe(0);
    expect(nextFocusIndex(-1, 4, true)).toBe(3);
  });
});
