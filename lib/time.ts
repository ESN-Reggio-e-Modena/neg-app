// Deterministic date helpers — avoid SSR/client TZ drift by parsing the ISO
// string manually rather than instantiating `new Date(iso)` (which localises).

export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG   = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDateOnly(iso: string): { year: number; month: number; day: number } | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
}

// "2026-07-15T18:30" → "18:30"
export function parseTime(iso: string): string {
  const m = iso.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : '';
}

// "2026-07-15T18:30" → "2026-07-15" (day key for grouping)
export function parseDateKey(iso: string): string {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : iso;
}

export function weekdayIndex(iso: string): number {
  const d = parseDateOnly(iso);
  if (!d) return 0;
  return new Date(Date.UTC(d.year, d.month, d.day)).getUTCDay();
}

export function formatDayShort(iso: string): string {
  const d = parseDateOnly(iso);
  if (!d) return iso;
  return `${d.day} ${MONTHS_SHORT[d.month].toUpperCase()}`;
}

export function formatDateRange(startIso: string, endIso: string): string {
  const s = parseDateOnly(startIso);
  const e = parseDateOnly(endIso);
  if (!s || !e) return '';
  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${MONTHS_LONG[e.month]} ${e.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${MONTHS_SHORT[s.month]} – ${e.day} ${MONTHS_SHORT[e.month]} ${e.year}`;
  }
  return `${s.day} ${MONTHS_SHORT[s.month]} ${s.year} – ${e.day} ${MONTHS_SHORT[e.month]} ${e.year}`;
}

export function formatDateRangeMono(startIso: string, endIso: string): string {
  const s = parseDateOnly(startIso);
  const e = parseDateOnly(endIso);
  if (!s || !e) return '';
  if (s.year === e.year && s.month === e.month) {
    return `${String(s.day).padStart(2,'0')} — ${String(e.day).padStart(2,'0')} ${MONTHS_SHORT[e.month].toUpperCase()} ${e.year}`;
  }
  return `${String(s.day).padStart(2,'0')} ${MONTHS_SHORT[s.month].toUpperCase()} — ${String(e.day).padStart(2,'0')} ${MONTHS_SHORT[e.month].toUpperCase()} ${e.year}`;
}

// Match datetime → compact display label: "15 JUL", plus " · HH:MM" when a
// time is present. Used by the public schedule and live-match lists.
export function fmtTime(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return '';
  const month = MONTHS_SHORT[Number(m[2]) - 1].toUpperCase();
  const day = String(Number(m[3])).padStart(2, '0');
  const hhmm = m[4] && m[5] ? ` · ${m[4]}:${m[5]}` : '';
  return `${day} ${month}${hhmm}`;
}

// Admin match lists: "15 Jul", plus ", HH:MM" when a time is present.
// Accepts datetime-local strings ('YYYY-MM-DDTHH:mm') and full ISO.
export function formatDatetime(iso: string): string {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return iso;
  const day = String(Number(m[3]));
  const month = MONTHS_SHORT[Number(m[2]) - 1];
  const time = m[4] && m[5] ? `, ${m[4]}:${m[5]}` : '';
  return `${day} ${month}${time}`;
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
}

// nowMs lets callers pass the current time so this stays pure (and renders
// zeros pre-mount, when nowMs is 0, to avoid SSR/hydration drift). Defaults to Date.now().
export function getTimeLeft(targetIso: string, nowMs: number = Date.now()): TimeLeft {
  if (!targetIso || !nowMs) return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  const diff = Math.max(0, target - nowMs);
  return {
    days:    Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours:   Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / 1000 / 60) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    total:   diff,
  };
}

export function pad2(n: number): string { return String(n).padStart(2, '0'); }
