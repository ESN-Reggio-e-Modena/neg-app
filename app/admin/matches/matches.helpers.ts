// Knockout stages are a fixed vocabulary. Group-stage labels are NOT hard-coded
// here — they come from the selected sport's `groups` array (data-driven, so any
// count or labelling works per edition). Stages outside both are preserved as a
// "legacy" option but new matches must pick from the list.
export const KNOCKOUT_STAGES = ['PI', 'QF', 'SF', 'F', '3rd'];

export interface FormState {
  sportId: string;
  teamAId: string;
  teamBId: string;
  stage: string;
  venue: string;
  datetime: string; // local datetime-input value
}

export const BLANK_FORM: FormState = {
  sportId: '',
  teamAId: '',
  teamBId: '',
  stage: '',
  venue: '',
  datetime: '',
};

