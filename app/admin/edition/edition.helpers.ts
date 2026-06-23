import type { Edition } from '@/types';

export type FormState = Omit<Edition, 'id'>;

export const BLANK_FORM: FormState = {
  year: new Date().getFullYear(),
  city: '',
  country: '',
  startDate: '',
  endDate: '',
  openingCeremonyDate: '',
  description: '',
  coverImageUrl: '',
};

export const EMPTY_ARRAY_JSON = '[]';

export function toFormState(e: Edition): FormState {
  const { id: _id, ...rest } = e;
  return rest;
}

export function toJsonString(val: unknown[] | undefined): string {
  return val && val.length > 0 ? JSON.stringify(val, null, 2) : EMPTY_ARRAY_JSON;
}

// Returns the parsed array, or null if the text isn't valid JSON / isn't an array.
export function parseJsonArray(json: string): unknown[] | null {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}
