# Phase 2b-3 — Accurate Advancement + Cleanups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** Replace the inaccurate "Top N per group advance" label/highlight with true best-third-place advancement, plus small correctness/cleanup items surfaced in the Phase 2b-2 review and live QA.

**Architecture:** A pure, tested `advancingSectionIds` engine helper decides exactly which sections advance (top `floor(advancing/groups)` per group always advance; the remaining `advancing − floor·groups` slots go to the best next-placed teams ranked by the existing cross-group PPG ranking). The sport page uses it to highlight rows and to label the advancement accurately. Other tasks are independent small fixes.

**Tech Stack:** TypeScript, vitest, Next.js 16, Firebase. No new deps.

## Global Constraints
- `lib/scoring/` stays pure. Engine source in `lib/scoring/`; never edit `functions/src/_shared/`.
- **App can be run + verified now** (a Firebase test project is wired in `.env.local`; Firestore is in open test mode). UI tasks should still pass `tsc`/`build`/`tests`; the controller will screenshot-verify.
- English-only. TDD for logic. Frequent commits.

## File Structure
- `lib/scoring/advance.ts` + `advance.test.ts` — `advancingSectionIds`.
- `lib/scoring/index.ts` — export it.
- `lib/scoring/standings.test.ts` — add a points-table-override case.
- `app/(public)/sports/[sportId]/page.tsx` — accurate labels + advancing highlight; delete dead `AllMatchesTab`.
- `app/(public)/overall/page.tsx` — use `useCurrentEdition().edition` instead of a second `subscribeEdition`.
- `lib/seed.ts` — guard that `advancing` is even (or handle odd) in `playoffSkeleton`.

---

### Task 1: `advancingSectionIds` helper (best-third-place)

**Files:** Create `lib/scoring/advance.ts`, `lib/scoring/advance.test.ts`; modify `lib/scoring/index.ts`.

**Interfaces:**
- Consumes: `computeGroupStandings`/`getGroupLabels` (groups.ts), `computeOverallGroupRanking` (overall.ts), `SportScoringConfig`, `Match`.
- Produces: `function advancingSectionIds(matches: Match[], advancing: number, config?: SportScoringConfig): Set<string>` — the set of section ids that qualify for the playoffs.

Logic:
- `groups = getGroupLabels(matches)`; if none or `advancing <= 0` → empty set.
- `perGroup = Math.floor(advancing / groups.length)`; `remainder = advancing - perGroup * groups.length`.
- For each group, compute its standings (config-aware); the top `perGroup` section ids always advance.
- The candidates for the remaining `remainder` slots are each group's `(perGroup)`-index row (0-based: the team just below the guaranteed cutoff, i.e. position `perGroup+1`). Rank those candidates by their position in `computeOverallGroupRanking(matches, config)` (PPG/ratio) and take the best `remainder`.
- Return the union as a Set. (Deterministic; ignores teams in groups too small to fill perGroup.)

- [ ] **Step 1: Failing test** `lib/scoring/advance.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { advancingSectionIds } from './advance';
import type { Match } from './_match-types';

// 3 groups; advancing=8 => perGroup=2 (6), remainder=2 best 3rd-placed.
// Build finished group matches so standings order is deterministic.
const g = (grp: string, a: string, b: string, sa: number, sb: number): Match => ({
  id: `${grp}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: grp, stage: grp,
});

describe('advancingSectionIds', () => {
  it('top-2 per group + 2 best third-placed (3 groups, advancing 8)', () => {
    // Each group: A>B>C by points; C is the 3rd-placed candidate.
    // Make G1.C and G2.C strong (more goals → higher PPG diff) so they beat G3.C.
    const matches: Match[] = [
      // Group 1: a1>b1>c1 ; c1 loses but scores a lot (high PPG diff candidate)
      g('Group 1','a1','b1',5,0), g('Group 1','a1','c1',5,4), g('Group 1','b1','c1',5,4),
      // Group 2: a2>b2>c2 ; c2 also scores a lot
      g('Group 2','a2','b2',5,0), g('Group 2','a2','c2',5,4), g('Group 2','b2','c2',5,4),
      // Group 3: a3>b3>c3 ; c3 scores nothing -> worst 3rd
      g('Group 3','a3','b3',5,0), g('Group 3','a3','c3',5,0), g('Group 3','b3','c3',5,0),
    ];
    const adv = advancingSectionIds(matches, 8);
    // top 2 of each group:
    for (const t of ['a1','b1','a2','b2','a3','b3']) expect(adv.has(t)).toBe(true);
    // 2 best third-placed: c1 and c2 (more goals), not c3:
    expect(adv.has('c1')).toBe(true);
    expect(adv.has('c2')).toBe(true);
    expect(adv.has('c3')).toBe(false);
    expect(adv.size).toBe(8);
  });
  it('clean split: advancing 4, 2 groups => top 2 each, no remainder', () => {
    const matches: Match[] = [
      g('Group 1','a1','b1',5,0), g('Group 1','a1','c1',5,0), g('Group 1','b1','c1',5,0),
      g('Group 2','a2','b2',5,0), g('Group 2','a2','c2',5,0), g('Group 2','b2','c2',5,0),
    ];
    const adv = advancingSectionIds(matches, 4);
    expect([...adv].sort()).toEqual(['a1','a2','b1','b2']);
  });
});
```

- [ ] **Step 2:** `npm test -- advance` → FAIL (module not found).
- [ ] **Step 3: Implement `lib/scoring/advance.ts`:**
```ts
import type { Match } from './_match-types';
import type { SportScoringConfig } from './types';
import { DEFAULT_CONFIG } from './types';
import { getGroupLabels, computeGroupStandings } from './groups';
import { computeOverallGroupRanking } from './overall';

export function advancingSectionIds(
  matches: Match[],
  advancing: number,
  config: SportScoringConfig = DEFAULT_CONFIG,
): Set<string> {
  const groups = getGroupLabels(matches);
  const out = new Set<string>();
  if (groups.length === 0 || advancing <= 0) return out;

  const perGroup = Math.floor(advancing / groups.length);
  const remainder = advancing - perGroup * groups.length;

  const candidates: string[] = []; // the (perGroup+1)-th team in each group
  for (const label of groups) {
    const rows = computeGroupStandings(matches, label, config);
    for (let i = 0; i < Math.min(perGroup, rows.length); i++) out.add(rows[i].sectionId);
    if (remainder > 0 && rows.length > perGroup) candidates.push(rows[perGroup].sectionId);
  }

  if (remainder > 0 && candidates.length > 0) {
    const overall = computeOverallGroupRanking(matches, config);
    const rank = new Map(overall.map((r, idx) => [r.sectionId, idx]));
    candidates
      .sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
      .slice(0, remainder)
      .forEach((id) => out.add(id));
  }
  return out;
}
```
- [ ] **Step 4:** `npm test -- advance && npm test` → PASS. Append `export * from './advance';` to `lib/scoring/index.ts`.
- [ ] **Step 5: Commit** — `feat(scoring): advancingSectionIds (top-N per group + best third-placed)`

---

### Task 2: Accurate advancement label + highlight on the sport page

**Files:** Modify `app/(public)/sports/[sportId]/page.tsx`.

Context: the hero shows "{groups} GROUPS · TOP {n} ADVANCE · {teams} TEAMS" and the group-standings tab shows "TOP {n} PER GROUP ADVANCE" and highlights the top `Math.round(advancing/groups)` rows per group — both derived from a per-group approximation that is wrong for 3-group/8-advance sports (shows "Top 3", implying 9 of 13).

Requirements:
1. Compute `const advancing = sportMatches.length ? advancingSectionIds(sportMatches, sport.advancing, config) : new Set()` once (import `advancingSectionIds` from `@/lib/scoring`).
2. Hero label: change to total-accurate copy, e.g. `{groupLabels.length} GROUPS · TOP {sport.advancing} ADVANCE · {teamCount} TEAMS` (so volleyball reads "TOP 8 ADVANCE"). Use `sport.advancing` for the number, not the per-group rounding.
3. Group-standings tab: replace the "TOP N PER GROUP ADVANCE" header with accurate copy, e.g. `Top {sport.advancing} advance to the playoffs`. Highlight a standings row as advancing iff `advancing.has(row.sectionId)` (instead of `index < round(advancing/groups)`). Keep the existing highlight styling.
4. Remove the now-unused per-group `Math.max(1, Math.round(sport.advancing / groupLabels.length))` expressions.
5. **Delete the dead `AllMatchesTab` component** (it is defined but never referenced in `TABS` or the tab switch — confirmed in Phase 2b-2 review). Remove only that component; leave everything else.
6. No copy/branding/PDF changes beyond the advancement labels.

- [ ] **Step 1:** Read the file; implement 1–5.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → clean / pass / TS-compiles.
- [ ] **Step 3:** Self-review (highlight uses the helper set; labels show true advancing count; AllMatchesTab gone; no other changes).
- [ ] **Step 4: Commit** — `feat(public): accurate best-third-place advancement label + highlight; drop dead AllMatchesTab`

---

### Task 3: Overall page — use shared edition; even-advancing guard

**Files:** Modify `app/(public)/overall/page.tsx`, `lib/seed.ts`.

Requirements:
1. `overall/page.tsx`: `useCurrentEdition()` already exposes `edition` (see `lib/edition.tsx`). Remove the local `const [edition,setEdition]=useState` + the `subscribeEdition` effect added in Phase 2b-2; read `edition` from `useCurrentEdition()` instead. Keep `pointsTable = edition?.pointsTable ?? DEFAULT_POINTS_TABLE` and everything downstream identical. (Removes a redundant second subscription to the same doc.)
2. `lib/seed.ts` `playoffSkeleton`: it computes `advancing/2` QF matches and the comment says "advancing must be even". Add a guard so an odd `advancing` can't silently produce a fractional/short QF count: `const qf = Math.floor(advancing / 2);` and if `advancing % 2 !== 0` `console.warn(...)` (or `throw` — choose throw to fail loudly at seed time). Use `qf` for the QF loop. (All current sports use even values, so behavior is unchanged; this just hardens it.)

- [ ] **Step 1:** Implement both.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → clean / pass / TS-compiles.
- [ ] **Step 3: Commit** — `refactor(public): single edition subscription; harden even-advancing in seed`

---

### Task 4: Points-table-override engine test

**Files:** Modify `lib/scoring/standings.test.ts`.

Add a test that a non-default `pointsTable` changes overall points (locks the Phase 2a threading):
```ts
it('honours a custom points table', () => {
  const sports = [{ id: 'fut', statType: 'goals' as const, scoring: { win: 3, draw: 1 } }];
  const sections = [
    { id: 'w', sportIds: ['fut'], noId: 'w', name: 'W' },
    { id: 'l', sportIds: ['fut'], noId: 'l', name: 'L' },
  ];
  const matches = [
    { id: 'f', editionId: 'e', sportId: 'fut', teamAId: 'w', teamBId: 'l',
      status: 'finished' as const, scoreA: 1, scoreB: 0, venue: '', datetime: 'F', stage: 'F' },
  ];
  const r = computeStandings(matches, sports, sections, { pointsTable: { 1: 25, 2: 18 }, now: 'x' });
  const pts = Object.fromEntries(r.overall.map((row) => [row.sectionId, row.points]));
  expect(pts['w']).toBe(25); // 1st under the custom table
  expect(pts['l']).toBe(18); // 2nd
});
```
- [ ] **Step 1:** Add the test; `npm test -- standings` → PASS (it should pass immediately — this locks existing behavior; if it FAILS, the threading is broken and must be fixed).
- [ ] **Step 2: Commit** — `test(scoring): lock points-table override in computeStandings`

---

## Self-Review
- Coverage: best-third advancement → Tasks 1–2; redundant subscription + even-advancing → Task 3; points-table test → Task 4; dead AllMatchesTab → Task 2.
- Placeholders: Tasks 1 & 4 have complete code+tests; Tasks 2–3 give precise requirements for existing files.
- Types: `advancingSectionIds(matches, advancing, config?)` consistent; reuses `computeOverallGroupRanking`/`computeGroupStandings`.
- Verification: controller will screenshot the volleyball group-standings tab after Task 2 to confirm "TOP 8 ADVANCE" + correct row highlighting on the live test project.

## Deferred to Phase 2b-4
- Full per-sport config editor inputs (group labels, win/draw, statType, advancing) in admin.
- Proper N-round bracket visualization incl. QF/PI on the public sport page.
- NEG copy still on a few surfaces (e.g. "FROM EVERY CORNER OF THE CONTINENT" home section reads IEG-style; sport-page modal "1st=9.." static prose) — fold into a small copy pass.
- Asset swaps (logo, partners, volunteer photos, schedule illustration) — user-supplied.
