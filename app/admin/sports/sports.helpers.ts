// Points table as a string map, so number <input>s edit cleanly.
export function toStrMap(table: Record<number, number>): Record<number, string> {
  return Object.fromEntries(Object.entries(table).map(([k, v]) => [k, String(v)]));
}

export interface FormState {
  name: string;
  icon: string;
  groups: string;
  statType: 'goals' | 'points' | 'sets';
  win: number;
  drawsAllowed: boolean;
  draw: number;
  advancing: number;
}

export const BLANK_FORM: FormState = {
  name: '',
  icon: '🏆',
  groups: 'Group 1',
  statType: 'goals',
  win: 3,
  drawsAllowed: true,
  draw: 1,
  advancing: 4,
};
