# Phase 2b-2 — NEG Read-Side Correctness + Points Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`).

**Goal:** Make the public/admin UI render the NEG data correctly — set-aware scores and standings columns, N-group "top-N advance", a points legend driven by the edition's configurable table, and graceful colors for all 4 sports — plus a points-table editor and a fix for the admin sport-edit clobber. Branding (IEG→NEG copy/PDF links) is Phase 3.

**Architecture:** A new pure `lib/scoring/display.ts` carries the set-vs-goal display logic (tested), so the JSX only formats. Public pages thread each sport's config into `computeGroupStandings` and branch columns/labels on `statType`. The overall points legend reads `edition.pointsTable`. A shared `makeNoId` helper de-duplicates the seed/admin NO logic.

**Tech Stack:** TypeScript, vitest, Next.js 16, React 19, Firebase. No new deps.

## Global Constraints

- `lib/scoring/` stays pure (no firebase/next/`@/types`/`@/lib/firebase`); use local types.
- Engine edited in `lib/scoring/`; `functions/src/_shared/` is generated — never edit it.
- **Cannot run the app here (no Firebase keys).** Verify via `tsc --noEmit`, `npm test`, `npm run build`. UI flagged for the user's manual QA.
- Do NOT change branding/copy/PDF links in this phase (Phase 3). Leave "IEG" strings as-is except where a line is being rewritten anyway for config reasons — if so, keep the existing text.
- statType semantics: `'sets'` → outcome by sets won, columns show sets; `'goals'`/`'points'` → outcome/columns by score.
- English-only. TDD for the pure helper. Frequent commits.

---

## File Structure

- `lib/scoring/display.ts` + `display.test.ts` — pure display helpers.
- `lib/scoring/noId.ts` + `noId.test.ts` — shared `makeNoId`.
- `lib/scoring/index.ts` — export both.
- `lib/seed.ts` — use shared `makeNoId`.
- `app/admin/sections/page.tsx` — use shared `makeNoId` (replace inline slugify-for-noId).
- `app/(public)/sports/[sportId]/page.tsx` — config-aware standings + set-aware scores + advancing + columns/footer + podium/bracket outcome.
- `app/(public)/overall/page.tsx` — points legend + placement map from `edition.pointsTable`.
- `lib/sportTheme.ts`, `components/public/ScheduleSection.tsx` — 4-sport colors + set-aware score display.
- `app/admin/sports/page.tsx` — fix config-clobber on edit; add a points-table editor (writes `Edition.pointsTable`).

---

### Task 1: Pure display helpers

**Files:**
- Create: `lib/scoring/display.ts`, `lib/scoring/display.test.ts`
- Modify: `lib/scoring/index.ts`

**Interfaces:**
- Consumes: `Match`/`ScoreSet` (`./_match-types`), `StatType` (`./types`), `setsWon` (`./sets`).
- Produces:
  - `function matchOutcome(match, statType): { aDisplay: number; bDisplay: number; aWon: boolean; bWon: boolean; decided: boolean }` — for `'sets'`: displays use `setsWon` counts, win by sets; else displays use `scoreA/scoreB`, win by score. `decided` = a finished match with a non-tie outcome.
  - `function groupColumns(statType): { diffLabel: string; forLabel: string; footer: string }` — `'sets'` → `{ diffLabel:'±Sets', forLabel:'SW', footer:'P = Played · ±Sets = Set difference · SW = Sets won · tiebreak: points · set diff · point ratio' }`; `'goals'` → goals labels; `'points'` → points labels.
  - `function groupDiffAndFor(row, statType): { diff: number; forValue: number }` — `'sets'` → `{ diff: setsFor-setsAgainst, forValue: setsFor }`; else `{ diff: scoreFor-scoreAgainst, forValue: scoreFor }`.

- [ ] **Step 1: Write the failing test** — `lib/scoring/display.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { matchOutcome, groupColumns, groupDiffAndFor } from './display';
import type { Match } from './_match-types';

const base = { id:'m', editionId:'e', sportId:'s', teamAId:'a', teamBId:'b', venue:'', datetime:'', stage:'F' } as const;

describe('matchOutcome', () => {
  it('goals: by score', () => {
    const m: Match = { ...base, status:'finished', scoreA:3, scoreB:1 };
    expect(matchOutcome(m, 'goals')).toEqual({ aDisplay:3, bDisplay:1, aWon:true, bWon:false, decided:true });
  });
  it('sets: displays + winner by sets won, not points', () => {
    const m: Match = { ...base, status:'finished', scoreA:54, scoreB:46,
      sets:[{scoreA:25,scoreB:5},{scoreA:13,scoreB:25},{scoreA:16,scoreB:16+ -0}] }; // see below
    // Use a clear 3-set: A wins set1, B wins set2 & set3 -> B wins 2-1 though A has more points
    const m2: Match = { ...base, status:'finished', scoreA:71, scoreB:55,
      sets:[{scoreA:25,scoreB:5},{scoreA:23,scoreB:25},{scoreA:23,scoreB:25}] };
    expect(matchOutcome(m2,'sets')).toEqual({ aDisplay:1, bDisplay:2, aWon:false, bWon:true, decided:true });
  });
  it('not decided when unfinished', () => {
    const m: Match = { ...base, status:'upcoming', scoreA:0, scoreB:0 };
    expect(matchOutcome(m,'goals').decided).toBe(false);
  });
});

describe('groupColumns / groupDiffAndFor', () => {
  it('sets labels + set diff', () => {
    expect(groupColumns('sets').forLabel).toBe('SW');
    expect(groupDiffAndFor({ setsFor:6, setsAgainst:2, scoreFor:100, scoreAgainst:80 } as any, 'sets'))
      .toEqual({ diff:4, forValue:6 });
  });
  it('goals labels + score diff', () => {
    expect(groupColumns('goals').forLabel).toBe('GF');
    expect(groupDiffAndFor({ setsFor:0, setsAgainst:0, scoreFor:10, scoreAgainst:4 } as any, 'goals'))
      .toEqual({ diff:6, forValue:10 });
  });
});
```
(Remove the stray `m` fixture; keep `m2`. Implementer: delete the first unused fixture line when writing.)

- [ ] **Step 2: Run** `npm test -- display` → FAIL (module not found).

- [ ] **Step 3: Implement `lib/scoring/display.ts`:**
```ts
import type { Match } from './_match-types';
import type { StatType } from './types';
import type { GroupRow } from './types';
import { setsWon } from './sets';

export function matchOutcome(match: Match, statType: StatType) {
  if (statType === 'sets') {
    const w = setsWon(match.sets ?? []);
    return { aDisplay: w.a, bDisplay: w.b, aWon: w.a > w.b, bWon: w.b > w.a,
             decided: match.status === 'finished' && w.a !== w.b };
  }
  return { aDisplay: match.scoreA, bDisplay: match.scoreB,
           aWon: match.scoreA > match.scoreB, bWon: match.scoreB > match.scoreA,
           decided: match.status === 'finished' && match.scoreA !== match.scoreB };
}

export function groupColumns(statType: StatType): { diffLabel: string; forLabel: string; footer: string } {
  if (statType === 'sets') return {
    diffLabel: '±Sets', forLabel: 'SW',
    footer: 'P = Played · ±Sets = Set difference · SW = Sets won · Tiebreakers: points · set difference · point ratio',
  };
  if (statType === 'points') return {
    diffLabel: '+/−', forLabel: 'PF',
    footer: 'P = Played · +/− = Point difference · PF = Points scored · Tiebreakers: points · point difference · points scored',
  };
  return {
    diffLabel: '+/−', forLabel: 'GF',
    footer: 'P = Played · +/− = Goal difference · GF = Goals scored · Tiebreakers: points · goal difference · goals scored',
  };
}

export function groupDiffAndFor(row: GroupRow, statType: StatType): { diff: number; forValue: number } {
  if (statType === 'sets') return { diff: row.setsFor - row.setsAgainst, forValue: row.setsFor };
  return { diff: row.scoreFor - row.scoreAgainst, forValue: row.scoreFor };
}
```

- [ ] **Step 4: Run** `npm test -- display && npm test` → PASS.
- [ ] **Step 5:** append `export * from './display';` to `lib/scoring/index.ts`.
- [ ] **Step 6: Commit** — `feat(scoring): set-aware display helpers (matchOutcome, groupColumns)`

---

### Task 2: Shared `makeNoId` helper

**Files:**
- Create: `lib/scoring/noId.ts`, `lib/scoring/noId.test.ts`
- Modify: `lib/scoring/index.ts`, `lib/seed.ts`, `app/admin/sections/page.tsx`

**Interfaces:**
- Produces: `function makeNoId(name: string): string` — `'no-' + slug(name with trailing " <digits>" removed)`; `slug` = lowercase, non-alphanumeric→'-', trim '-'.

- [ ] **Step 1: Failing test** `lib/scoring/noId.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { makeNoId } from './noId';
describe('makeNoId', () => {
  it('groups numbered siblings + unnumbered base', () => {
    expect(makeNoId('ESN Roma ASE 1')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Roma ASE 2')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Roma ASE')).toBe('no-esn-roma-ase');
    expect(makeNoId('ESN Napoli 1')).toBe('no-esn-napoli');
    expect(makeNoId('ESN MoRe')).toBe('no-esn-more');
  });
});
```
- [ ] **Step 2: Run** `npm test -- noId` → FAIL.
- [ ] **Step 3: Implement** `lib/scoring/noId.ts`:
```ts
export function makeNoId(name: string): string {
  const base = name.replace(/\s+\d+$/, '').trim();
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return 'no-' + slug;
}
```
- [ ] **Step 4: Run** `npm test -- noId` → PASS.
- [ ] **Step 5: Adopt it.** Append `export * from './noId';` to the barrel. In `lib/seed.ts`, replace the local `makeNoId` body with an import from `@/lib/scoring` (delete the duplicate). In `app/admin/sections/page.tsx`, import `makeNoId` from `@/lib/scoring` and set `noId: makeNoId(form.name)` (replacing the `slugify(form.name)` noId — keep the local `slugify` only if still used elsewhere; otherwise remove it). Run `npx tsc --noEmit && npm test` → clean + pass.
- [ ] **Step 6: Commit** — `refactor: shared makeNoId helper for seed + admin sections`

---

### Task 3: Public sport page — config-aware standings + set-aware scores

**Files:**
- Modify: `app/(public)/sports/[sportId]/page.tsx`

**Interfaces:**
- Consumes: `computeGroupStandings(matches, group, config)`, `sportConfigOf` (`@/lib/scoring`), `matchOutcome`/`groupColumns`/`groupDiffAndFor` (`@/lib/scoring`), the route `sport`.

Requirements (read the file fully first; follow its styling):
1. Compute `const config = sportConfigOf(sport)` once the sport is resolved; pass it to every `computeGroupStandings(sportMatches, label, config)` call (overview + full standings tab).
2. Group table columns: replace the hardcoded `+/−` / `GF` headers and the `row.scoreFor - row.scoreAgainst` / `row.scoreFor` cells with `groupColumns(config.statType)` labels and `groupDiffAndFor(row, config.statType)` values. Replace the hardcoded footer/tiebreaker text with `groupColumns(config.statType).footer`.
3. "Top N advance" text: replace `Math.ceil(4 / groupLabels.length)` with `Math.max(1, Math.round(sport.advancing / groupLabels.length))`.
4. `getRecentForm`: decide W/L/D via `matchOutcome(m, config.statType)` (use aWon/bWon relative to the team) instead of raw `scored > conceded`.
5. Every public score display (MatchRow line ~145, 3rd-place panel ~456, bracket score feed ~78, podium winner ~98): use `matchOutcome(match, config.statType)` — show `aDisplay–bDisplay` (set counts for set sports, scores otherwise) and decide winners by `aWon/bWon`. For the bracket library scores, feed the displays.
6. QF/PI: do not break. At minimum, ensure the full-match list still lists QF/PI matches (it already lists all matches by stage label). The `react-tournament-bracket` tree may still show only SF/F — leave the bracket viz scope unchanged but make sure no crash when QF/PI exist (they're just additional stage rows). Do NOT build a new bracket viz here.
7. Do NOT touch the PDF links / "IEG" copy (Phase 3).

- [ ] **Step 1:** Read the file, implement requirements 1–7.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → tsc clean, tests pass, Next TS-compiles (prerender Firebase-key failure is pre-existing/OK).
- [ ] **Step 3:** Self-review (config passed everywhere; set sports show set scores + set columns; goals/points unchanged; advancing text correct; no copy/PDF changes).
- [ ] **Step 4: Commit** — `feat(public): config-aware standings + set-aware scores on sport page`

---

### Task 4: Overall points legend from edition table

**Files:**
- Modify: `app/(public)/overall/page.tsx`

Requirements:
1. Read the edition (it has `pointsTable?`). `useCurrentEdition()` currently returns `editionId`/`loading`; fetch the edition doc (via `getEdition(editionId)` in an effect, or `subscribeEdition`) to get `pointsTable`. Use `edition?.pointsTable ?? DEFAULT_POINTS_TABLE` (import `DEFAULT_POINTS_TABLE` from `@/lib/scoring`).
2. `PointsLegend`: iterate the table's actual keys (sorted ascending), not the hardcoded `[1,2,3,4,5,6]`; render each placement→points from the resolved table.
3. `POINTS_TO_PLACEMENT`: derive from the resolved table, not the static `IEG_POINTS_TABLE`.
4. Do NOT change the "IEG Rulebook" label / PDF link (Phase 3).

- [ ] **Step 1:** Implement. (If wiring the edition fetch is awkward, `subscribeEdition(editionId, setEdition)` in a `useEffect` mirrors existing subscription patterns in the file.)
- [ ] **Step 2:** `npx tsc --noEmit && npm run build` → clean / TS-compiles.
- [ ] **Step 3: Commit** — `feat(public): overall points legend reads edition pointsTable`

---

### Task 5: 4-sport colors + set-aware schedule scores

**Files:**
- Modify: `lib/sportTheme.ts`, `components/public/ScheduleSection.tsx`

Requirements:
1. `lib/sportTheme.ts` `getSportTheme`: add explicit branches so "Street Basket" (matches `basket`) and "Beach Volley" (matches `beach`) get sensible distinct colors/vectors (beach distinct from indoor volley if a vector exists; otherwise reuse the volley vector but a distinct accent color). Keep graceful grey fallback. Keep keying by name (substring) — just add a `beach` branch BEFORE the generic `volley` branch so beach volley doesn't collapse into indoor volley's exact theme.
2. `components/public/ScheduleSection.tsx`: (a) replace the local `getSportColor` with `getSportTheme(sportName).color` (import it) so all 4 sports get colors; (b) the score display `{ev.scoreA}–{ev.scoreB}` must use set counts for set sports — add `sets?: ScoreSet[]` + the sport's `statType` to the `ScheduleEvent` shape (it already has access to sports/matches upstream) and render via `matchOutcome`. If threading `statType` into ScheduleEvent is heavy, the minimal correct approach: include `statType` on each event when building events, and use `matchOutcome({...},statType)`.
3. Do NOT change the "IEG Porto 2026" banner string (Phase 3).

- [ ] **Step 1:** Implement. Read both files first. Keep changes minimal.
- [ ] **Step 2:** `npx tsc --noEmit && npm run build` → clean / TS-compiles.
- [ ] **Step 3: Commit** — `feat(public): 4-sport colors + set-aware schedule scores`

---

### Task 6: Admin — stop clobbering sport config on edit + points-table editor

**Files:**
- Modify: `app/admin/sports/page.tsx`

**Interfaces:**
- Consumes: `saveEdition`/`getEdition` or `subscribeEdition` (`@/lib/firestore`), `Edition.pointsTable`, the current edition id.

Requirements:
1. **Config-clobber fix (bug):** `handleSave` currently writes hardcoded `groups/scoring/statType/advancing` on every save, destroying an existing sport's real config when only name/icon were edited. Fix: when editing an existing sport, **preserve its existing config** (spread the existing sport's `groups/scoring/statType/advancing` into the payload); only use the defaults when creating a NEW sport. (No new per-sport config inputs required in this task — just stop overwriting.)
2. **Points-table editor:** add a small editor (in the existing `RulebookReference` area or a new panel) that loads the current edition's `pointsTable` (fallback `DEFAULT_POINTS_TABLE`) and lets the admin edit the points for placements 1..N (start with the existing keys; allow editing each integer). On save, write `saveEdition({ ...edition, pointsTable }, editionId)`. Keep it minimal — a row per placement with a number input and one Save button. Replace the static `IEG_POINTS_TABLE` display with this editable table bound to the edition.
3. Leave other "IEG"/rulebook prose for Phase 3 except the points table which is now editable.

- [ ] **Step 1:** Read the file, implement 1–2.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → clean / pass / TS-compiles.
- [ ] **Step 3:** Self-review (edit no longer clobbers config; points editor reads + writes `edition.pointsTable`; create still uses defaults).
- [ ] **Step 4: Commit** — `feat(admin): preserve sport config on edit + editable points table`

---

## Self-Review

- **Spec coverage:** read-side set-awareness → Tasks 1,3,5. N-group advancing → Task 3. configurable points legend → Tasks 4,6. 4-sport colors → Task 5. noId reconciliation → Task 2. config-clobber fix + points editor → Task 6. Full per-sport config-editor inputs (groups/scoring/statType) → **deferred to Phase 2b-3** (seed sets them correctly; edit now preserves them). Branding/PDF/copy → **Phase 3**.
- **Placeholder scan:** pure helpers (Tasks 1–2) have complete code + tests; UI tasks give precise requirements for large existing files (the documented pragmatic approach). The Task 1 test note flags deleting the stray fixture line.
- **Type consistency:** `matchOutcome(match, statType)`, `groupColumns(statType)`, `groupDiffAndFor(row, statType)`, `makeNoId(name)` consistent across tasks. `GroupRow` has setsFor/setsAgainst (Phase 2a).
- **Verification honesty:** UI tasks (3–6) are tsc/build/test-verified only; the user must manually QA rendering in a Firebase env.

## Deferred

- Phase 2b-3: full per-sport config editor inputs (group labels, win/draw, statType, advancing); a proper N-round bracket visualization incl. QF/PI; even-`advancing` guard; pointsTable-override engine test.
- Phase 3: IEG→NEG branding (copy, hero, logo/colors, Cesenatico content, PDF rulebook links + Beach Volley rules).
