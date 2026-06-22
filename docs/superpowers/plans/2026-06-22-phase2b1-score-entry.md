# Phase 2b-1 — Set-Based Score Entry + Knockout Guard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Let the OC enter results for every sport type — per-set scores for set-based sports (volleyball, beach volley) alongside the existing integer entry for goal/point sports (futsal, street basket) — and ensure the automatic knockout-seeding never overwrites the OC's manually-assigned bespoke brackets.

**Architecture:** A tiny pure helper (`setsToTotals`) converts per-set scores into the total-points `scoreA/scoreB` the engine already reads, while `match.sets` carries the per-set detail the engine uses to decide set-based wins. The admin matches page branches its score editor on the sport's `statType`. The auto-seeder is guarded so it only group-seeds semi-finals when there is no bespoke bracket (no quarter-finals) present.

**Tech Stack:** TypeScript, vitest, Next.js 16, React 19, Firebase. No new deps.

## Global Constraints

- `lib/scoring/` stays **pure** (no firebase/next/`@/types`/`@/lib/firebase`); engine files use local types (`./_match-types`, `./types`).
- Engine source edited in `lib/scoring/`; `functions/src/_shared/` is generated — never edit it.
- `statType` semantics: `'sets'` ⇒ winner decided by sets won, `match.sets` holds per-set `{scoreA,scoreB}`, and `match.scoreA/scoreB` hold the **total points across sets** (used for tiebreaker stats). `'goals'`/`'points'` ⇒ `match.scoreA/scoreB` are the score, `match.sets` unused.
- **Cannot run the app in this environment** (no Firebase keys). Verify via `tsc --noEmit`, `npm test`, `npm run build` (TS compile). UI behaviour is flagged for the user's manual QA — do not claim runtime-verified.
- English-only. TDD for logic. Frequent commits.

---

## File Structure

- `lib/scoring/sets.ts` — pure `setsToTotals(sets)` + `setsWonFromSets(sets)` helpers (the latter extracted/shared with groups.ts if useful; otherwise standalone).
- `lib/scoring/sets.test.ts` — unit tests.
- `lib/scoring/seedings.ts` — guard `computeSFSeedings` to bail when QF matches exist.
- `lib/scoring/seedings.test.ts` — guard test (new file or appended).
- `lib/scoring/index.ts` — export sets helper.
- `app/admin/matches/page.tsx` — set-aware score editor.
- `types/index.ts` — (already has `sets?: ScoreSet[]`; no change expected — confirm).

---

### Task 1: Pure `setsToTotals` helper

**Files:**
- Create: `lib/scoring/sets.ts`
- Create: `lib/scoring/sets.test.ts`
- Modify: `lib/scoring/index.ts`

**Interfaces:**
- Consumes: `ScoreSet` from `./_match-types`.
- Produces:
  - `function setsToTotals(sets: ScoreSet[]): { scoreA: number; scoreB: number }` — sums per-set points.
  - `function setsWon(sets: ScoreSet[]): { a: number; b: number }` — counts sets each side won (set with higher score wins; equal set ignored).

- [ ] **Step 1: Write the failing test**

`lib/scoring/sets.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { setsToTotals, setsWon } from './sets';

describe('setsToTotals', () => {
  it('sums points across sets', () => {
    expect(setsToTotals([{ scoreA: 21, scoreB: 15 }, { scoreA: 18, scoreB: 21 }, { scoreA: 15, scoreB: 10 }]))
      .toEqual({ scoreA: 54, scoreB: 46 });
  });
  it('handles empty', () => {
    expect(setsToTotals([])).toEqual({ scoreA: 0, scoreB: 0 });
  });
});

describe('setsWon', () => {
  it('counts set winners, ignores equal sets', () => {
    expect(setsWon([{ scoreA: 21, scoreB: 15 }, { scoreA: 18, scoreB: 21 }, { scoreA: 15, scoreB: 10 }]))
      .toEqual({ a: 2, b: 1 });
    expect(setsWon([{ scoreA: 10, scoreB: 10 }])).toEqual({ a: 0, b: 0 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- sets`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `lib/scoring/sets.ts`**

```ts
import type { ScoreSet } from './_match-types';

export function setsToTotals(sets: ScoreSet[]): { scoreA: number; scoreB: number } {
  let scoreA = 0, scoreB = 0;
  for (const s of sets) { scoreA += s.scoreA; scoreB += s.scoreB; }
  return { scoreA, scoreB };
}

export function setsWon(sets: ScoreSet[]): { a: number; b: number } {
  let a = 0, b = 0;
  for (const s of sets) { if (s.scoreA > s.scoreB) a++; else if (s.scoreB > s.scoreA) b++; }
  return { a, b };
}
```

- [ ] **Step 4: Run test to verify it passes + full suite**

Run: `npm test -- sets && npm test`
Expected: PASS; full suite green, pristine.

- [ ] **Step 5: Add to barrel** — append to `lib/scoring/index.ts`: `export * from './sets';`

- [ ] **Step 6: Commit**

```bash
git add lib/scoring/sets.ts lib/scoring/sets.test.ts lib/scoring/index.ts
git commit -m "feat(scoring): setsToTotals + setsWon helpers for set-based score entry"
```

---

### Task 2: Guard auto-seeding against bespoke brackets

**Files:**
- Modify: `lib/scoring/seedings.ts`
- Modify: `lib/scoring/seedings.test.ts` (create if absent)

**Interfaces:**
- Consumes: `stageType` (groups.ts).
- Produces: `computeSFSeedings` unchanged signature; new behaviour: returns `null` when any match in the sport is a `QF` stage (a bespoke bracket the OC seeds manually — the group→SF auto-seed must not fire).

Rationale: NEG futsal/volley/beach have 3–4 groups (already `null`) but **street basket has 2 groups + QF**; without this guard `computeSFSeedings` would wrongly fill the SFs from group standings instead of from the QF winners. `computeFinalSeedings` (SF→F/3rd) is left intact — deriving the final and 3rd-place from finished SF results is correct for any bracket.

- [ ] **Step 1: Write the failing test**

Create/append `lib/scoring/seedings.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { computeSFSeedings } from './seedings';
import type { Match } from './_match-types';

const m = (stage: string, a: string, b: string, sa = 0, sb = 0, status: Match['status'] = 'finished'): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('computeSFSeedings bespoke-bracket guard', () => {
  it('returns null when QF matches exist (manual bracket)', () => {
    // One finished group + 2 SF + a QF present => must NOT group-seed.
    const matches: Match[] = [
      m('Group 1', 'a', 'b', 2, 1), m('Group 1', 'a', 'c', 2, 0), m('Group 1', 'b', 'c', 1, 1),
      m('QF', 'TBD', 'TBD'),
      m('SF', 'TBD', 'TBD'), m('SF', 'TBD', 'TBD'),
    ];
    expect(computeSFSeedings(matches)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- seedings`
Expected: FAIL — current code would attempt to seed (returns a non-null array or null for the wrong reason). Confirm the assertion fails (it returns a seeding array because the single group is complete and there are 2 SFs).
(If it already returns null because group standings < 4, adjust the fixture so the group has ≥4 teams so the only thing forcing null is the new guard.)

- [ ] **Step 3: Implement the guard**

In `lib/scoring/seedings.ts` `computeSFSeedings`, near the top (after computing `groupMatches` / before the group-based seeding), add:
```ts
// Bespoke bracket present (quarter-finals) => the OC seeds the knockout manually.
if (sportMatches.some((mm) => stageType(mm.stage) === 'QF')) return null;
```
Ensure `stageType` is imported (it already is in seedings.ts).

- [ ] **Step 4: Run test to verify it passes + full suite + functions build**

Run: `npm test -- seedings && npm test && (cd functions && npm run build)`
Expected: PASS; full suite green; functions build clean (the guard is in the shared engine the function syncs).

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/seedings.ts lib/scoring/seedings.test.ts
git commit -m "fix(scoring): don't auto-seed SFs when a bespoke bracket (QF) is present"
```

---

### Task 3: Set-aware score editor in the admin matches page

**Files:**
- Modify: `app/admin/matches/page.tsx`

**Interfaces:**
- Consumes: `setsToTotals` (Task 1), the sport's `statType` (each match's sport, looked up by `match.sportId`), `saveMatch`, `ScoreSet`.

Context for the implementer: the page subscribes to `sports` and `matches`. Score editing currently flows: a "set score" affordance calls `onStartEditScore(id, scoreA, scoreB)` → component state `tempScoreA/tempScoreB` → `handleScoreChange(id, scoreA, scoreB)` → `saveMatch({...m, scoreA, scoreB}, id)` → local state update + `recomputeAndSaveStandings` + `autoAssignKnockoutTeams`. Read the file fully before editing; follow its existing styling/patterns. Keep the integer editor for `statType` `'goals'`/`'points'` exactly as-is.

Requirements (set-based sports only — `statType === 'sets'`):
1. Determine the editing match's sport via `sports.find((s) => s.id === match.sportId)`; read its `statType` (default `'goals'` if missing).
2. When `statType === 'sets'`, the score editor shows a **per-set editor**: a list of sets, each with two integer inputs (team A points, team B points), an "add set" button, and a "remove set" control per row. Seed it from `match.sets ?? []` (fallback: if a finished set-sport match has no `sets` but has scoreA/scoreB, start with one set of those values).
3. On save for a set sport: build `sets: ScoreSet[]` from the rows (drop fully-empty trailing rows), compute totals with `setsToTotals(sets)`, and call `saveMatch({ ...m, sets, scoreA: totals.scoreA, scoreB: totals.scoreB }, id)`. Update local state with the new `sets` + totals. Keep the existing `recomputeAndSaveStandings` + `autoAssignKnockoutTeams` calls unchanged.
4. Display of a finished set-sport match shows the set count (e.g. "2–1 (sets)") or the per-set summary — minimal, follow existing display patterns; the integer total may also show. Do not over-build.
5. Goal/point sports: unchanged behaviour and unchanged UI.

- [ ] **Step 1: Read the file and implement**

Read `app/admin/matches/page.tsx` end-to-end. Implement the set-aware editor per the requirements above, reusing existing component structure (both the desktop row and the mobile card score editors must support sets — or factor a shared score-editor sub-component if cleaner, but do not restructure unrelated code). Import `setsToTotals` from `@/lib/scoring` and `ScoreSet` from `@/types`.

- [ ] **Step 2: Typecheck + build + tests**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tsc clean; tests 19/19 (Tasks 1–2 added cases) pass; Next build TS-compiles (static prerender may fail on missing Firebase env keys — pre-existing, not a blocker).

- [ ] **Step 3: Self-review against requirements**

Confirm: integer editor untouched for goals/points; set editor writes `sets` + derived totals; both desktop and mobile editors handle sets; no unrelated refactors.

- [ ] **Step 4: Commit**

```bash
git add app/admin/matches/page.tsx
git commit -m "feat(admin): per-set score entry for set-based sports (volleyball, beach volley)"
```

---

## Self-Review

- **Spec coverage:** "operate the tournament — score entry per statType" → Tasks 1 (totals helper) + 3 (UI). "manual knockout not clobbered" → Task 2 (guard). Per-sport config editor + points-table editor → **Phase 2b-2** (separate plan). Public read-side generalization → Phase 2b-2/3.
- **Placeholder scan:** Task 3 gives precise requirements rather than full code because it edits a 1074-line existing file following its own patterns; the pure logic (Tasks 1–2) has complete code + tests. No "TBD" placeholders.
- **Type consistency:** `setsToTotals(sets): {scoreA,scoreB}`, `setsWon(sets): {a,b}`, `ScoreSet` from `@/types`/`./_match-types` (structurally identical). `computeSFSeedings` signature unchanged.
- **Verification honesty:** UI cannot be runtime-verified here (no Firebase keys) — Task 3 verifies by tsc/build/tests; the user must manually QA the set editor in their Firebase env.

## Deferred to Phase 2b-2

- Admin per-sport config editor (groups/scoring/statType/advancing).
- Admin points-table editor (writes `Edition.pointsTable`), generalizing the fixed `[1..6]` display.
- Public read-side generalization for set-stat columns / N groups / multi-team display.
- Reconcile admin-section `noId` scheme via a shared `makeNoId` helper.
