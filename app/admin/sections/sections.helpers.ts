export interface FormState {
  name: string;
  country: string;
  flagEmoji: string;
  logoUrl: string;
  sportIds: string[];
}

export const BLANK_FORM: FormState = { name: '', country: '', flagEmoji: '🏳️', logoUrl: '', sportIds: [] };
