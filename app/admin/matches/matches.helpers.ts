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

// datetime-local inputs are naïve strings; we store them as-is so round-tripping works.
// Firestore stores them verbatim and the public site interprets them as local time.
export function formatDatetime(iso: string): string {
  if (!iso) return '—';
  // Store format may be 'YYYY-MM-DDTHH:mm' (datetime-local) or full ISO.
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
