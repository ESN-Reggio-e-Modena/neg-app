# Phase 1 — Generalized Scoring Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the duplicated, ≤2-group IEG scoring logic with one shared, config-driven engine (N uneven groups, PPG cross-group ranking, sport-specific stats, real multi-team-section cascade, admin-configurable points table) consumed by both the Next.js app and the Cloud Function.

**Architecture:** A single pure-TypeScript engine in `lib/scoring/` with no Firebase/Next imports. The Next app imports it directly via the `@/` alias. The Cloud Function gets a byte-identical copy synced into `functions/src/_shared/` by a prebuild script (Firebase deploys only the `functions/` dir, so a relative import outside it would not bundle). This makes drift impossible: there is one editable source. Functions are tested with vitest against numbers taken verbatim from the real NEG tournament sheets.

**Tech Stack:** TypeScript, vitest (new devDep), Next.js 16, firebase-admin (functions). No other new runtime deps.

## Global Constraints

- Engine module is **pure**: no imports from `firebase`, `firebase-admin`, `next`, or `@/lib/firebase`. Only `@/types` (type-only) and other `lib/scoring/` files.
- The engine must stay **backward compatible** with current data: when no explicit sport config is supplied, default to `{ win: 3, draw: 1, statType: 'goals' }` and infer groups from match stages. The running IEG app must not break.
- **English-only** copy (per PLAN.md). No data-model changes in this phase (Team/Section split is Phase 2) — engine takes config/ids as explicit parameters.
- Edit `lib/scoring/` source only; **never** edit `functions/src/_shared/` (generated, gitignored).
- Frequent commits: one per task minimum.

---

## File Structure

- `lib/scoring/types.ts` — engine-internal types (`SportScoringConfig`, `GroupRow`, `StageType`, `PointsTable`).
- `lib/scoring/groups.ts` — `computeGroupStandings`, `getGroupLabels`, stage parsing.
- `lib/scoring/overall.ts` — `computeOverallGroupRanking` (PPG).
- `lib/scoring/placements.ts` — `derivePlacements` (N groups + playoff stages).
- `lib/scoring/points.ts` — `pointsFor`, `awardPointsForSport` (cascade + table).
- `lib/scoring/index.ts` — barrel re-export.
- `lib/scoring/*.test.ts` — vitest unit tests (co-located).
- `lib/iegPoints.ts` — becomes a thin re-export shim from `lib/scoring` (keeps existing imports working), then callers migrate.
- `functions/scripts/sync-shared.mjs` — copies `lib/scoring/*.ts` → `functions/src/_shared/`.
- `functions/src/index.ts` — delete the inlined engine; import from `./_shared`.
- `vitest.config.ts`, `package.json` (test script + devDep), `functions/package.json` (prebuild), `.gitignore`.

---

### Task 0: Test infrastructure

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

- [ ] **Step 1: Add vitest as a devDependency**

Run:
```bash
npm install -D vitest@^2
```
Expected: `vitest` appears under `devDependencies` in `package.json`.

- [ ] **Step 2: Add a test script**

In `package.json`, add to `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: { include: ['lib/**/*.test.ts'], environment: 'node' },
  resolve: { alias: { '@': resolve(__dirname, '.') } },
});
```

- [ ] **Step 4: Verify the runner works (no tests yet)**

Run: `npm test`
Expected: exits 0 with "No test files found" (or runs 0 tests). Not an error.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vitest.config.ts
git commit -m "test: add vitest runner with @ alias"
```

---

### Task 1: Engine types

**Files:**
- Create: `lib/scoring/types.ts`

**Interfaces:**
- Produces:
  - `type StatType = 'goals' | 'points' | 'sets'`
  - `interface SportScoringConfig { win: number; draw: number | null; statType: StatType }`
  - `const DEFAULT_CONFIG: SportScoringConfig` = `{ win: 3, draw: 1, statType: 'goals' }`
  - `type PointsTable = Record<number, number>`
  - `const DEFAULT_POINTS_TABLE: PointsTable` = `{1:9,2:6,3:4,4:3,5:2,6:1}`
  - `interface GroupRow { sectionId: string; played: number; won: number; drawn: number; lost: number; scoreFor: number; scoreAgainst: number; setsFor: number; setsAgainst: number; points: number }`
  - `type StageType = 'group' | 'PI' | 'QF' | 'SF' | 'F' | '3rd' | 'unknown'`

- [ ] **Step 1: Write the types file**

```ts
// Pure engine types. No Firebase/Next imports.

export type StatType = 'goals' | 'points' | 'sets';

export interface SportScoringConfig {
  win: number;
  draw: number | null; // null => draws impossible (volley/beach)
  statType: StatType;
}

export const DEFAULT_CONFIG: SportScoringConfig = { win: 3, draw: 1, statType: 'goals' };

// placement (1-based) -> overall NEG points. Admin-editable; IEG values are the seed.
export type PointsTable = Record<number, number>;
export const DEFAULT_POINTS_TABLE: PointsTable = { 1: 9, 2: 6, 3: 4, 4: 3, 5: 2, 6: 1 };

export interface GroupRow {
  sectionId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;     // goals or points scored (raw)
  scoreAgainst: number;
  setsFor: number;      // sets won (set-based sports; 0 otherwise)
  setsAgainst: number;
  points: number;       // group match points (win/draw/loss)
}

export type StageType = 'group' | 'PI' | 'QF' | 'SF' | 'F' | '3rd' | 'unknown';
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/scoring/types.ts
git commit -m "feat(scoring): engine types and defaults"
```

---

### Task 2: Stage parsing + group labels

**Files:**
- Create: `lib/scoring/groups.ts`
- Create: `lib/scoring/groups.test.ts`

**Interfaces:**
- Consumes: `StageType` (Task 1), `Match`, `MatchStage` from `@/types`.
- Produces:
  - `function stageType(stage: string | undefined): StageType`
  - `function isGroupStage(stage: string | undefined): boolean`
  - `function groupLabel(stage: string): string`
  - `function getGroupLabels(matches: Match[]): string[]`

- [ ] **Step 1: Write the failing test**

`lib/scoring/groups.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { stageType, isGroupStage, getGroupLabels } from './groups';
import type { Match } from '@/types';

const m = (stage: string): Match => ({
  id: stage, editionId: 'e', sportId: 's', teamAId: 'a', teamBId: 'b',
  status: 'finished', scoreA: 0, scoreB: 0, venue: '', datetime: '', stage,
});

describe('stageType', () => {
  it('parses all NEG stages', () => {
    expect(stageType('Group A')).toBe('group');
    expect(stageType('Group 4')).toBe('group');
    expect(stageType('PI')).toBe('PI');
    expect(stageType('QF')).toBe('QF');
    expect(stageType('SF')).toBe('SF');
    expect(stageType('F')).toBe('F');
    expect(stageType('3rd')).toBe('3rd');
    expect(stageType('nonsense')).toBe('unknown');
    expect(stageType(undefined)).toBe('unknown');
  });
});

describe('getGroupLabels', () => {
  it('returns sorted distinct group labels', () => {
    expect(getGroupLabels([m('Group 2'), m('Group 1'), m('Group 1'), m('SF')]))
      .toEqual(['Group 1', 'Group 2']);
  });
});

describe('isGroupStage', () => {
  it('true only for group stages', () => {
    expect(isGroupStage('Group 3')).toBe(true);
    expect(isGroupStage('QF')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- groups`
Expected: FAIL — cannot find module `./groups`.

- [ ] **Step 3: Write the implementation**

`lib/scoring/groups.ts`:
```ts
import type { Match, MatchStage } from '@/types';
import type { StageType } from './types';

export function stageType(stage: string | undefined): StageType {
  if (!stage) return 'unknown';
  const s = stage.trim();
  if (/^group\b/i.test(s)) return 'group';
  if (s === 'PI') return 'PI';
  if (s === 'QF') return 'QF';
  if (s === 'SF') return 'SF';
  if (s === 'F') return 'F';
  if (s === '3rd') return '3rd';
  return 'unknown';
}

export function isGroupStage(stage: string | undefined): boolean {
  return stageType(stage) === 'group';
}

export function groupLabel(stage: MatchStage): string {
  return stage.trim();
}

export function getGroupLabels(matches: Match[]): string[] {
  const labels = new Set<string>();
  for (const mm of matches) if (isGroupStage(mm.stage)) labels.add(groupLabel(mm.stage));
  return [...labels].sort();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- groups`
Expected: PASS (3 suites).

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/groups.ts lib/scoring/groups.test.ts
git commit -m "feat(scoring): stage parsing and group labels (PI/QF stages added)"
```

---

### Task 3: Group standings with sport-specific stats

**Files:**
- Modify: `lib/scoring/groups.ts`
- Modify: `lib/scoring/groups.test.ts`

**Interfaces:**
- Consumes: `SportScoringConfig`, `DEFAULT_CONFIG`, `GroupRow` (Task 1).
- Produces: `function computeGroupStandings(matches: Match[], group: string, config?: SportScoringConfig): GroupRow[]`

Notes: only finished matches count. Both teams registered (zeros) even before playing. `BYE` excluded. For `statType: 'sets'`, `scoreA/scoreB` hold total points and `match.sets` holds per-set; sets won are counted from `match.sets`. Win/draw/loss for set sports is decided by sets won; `config.draw === null` means equal scores cannot occur (guard: treat as the higher-set team winning, else skip). Tiebreakers: points, then (sets diff if set-based) , then score diff, then scoreFor, then sectionId.

- [ ] **Step 1: Write the failing tests (real sheet numbers)**

Append to `lib/scoring/groups.test.ts`:
```ts
import { computeGroupStandings } from './groups';

const goalMatch = (a: string, b: string, sa: number, sb: number, stage = 'Group 1'): Match => ({
  id: `${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: '', stage,
});

describe('computeGroupStandings — futsal Group 1 (real sheet)', () => {
  // Final table: Perugia 10pts(3W1D), GEG Genova 5(1W2D1L), Roma ASE1 1(0W1D3L)
  // Reconstruct a 3-team double round-robin that yields those W/D/L and points.
  const matches: Match[] = [
    // Perugia vs Genova: 1 win + 1 draw for Perugia over the pair set
    goalMatch('Perugia', 'Genova', 3, 1),
    goalMatch('Genova', 'Perugia', 2, 2),
    // Perugia vs RomaASE1: Perugia 2 wins
    goalMatch('Perugia', 'RomaASE1', 4, 1),
    goalMatch('RomaASE1', 'Perugia', 0, 3),
    // Genova vs RomaASE1: Genova 1 draw, RomaASE1 1 draw + Genova... target Genova 1W2D1L, RomaASE1 0W1D3L
    goalMatch('Genova', 'RomaASE1', 1, 0),
    goalMatch('RomaASE1', 'Genova', 1, 1),
  ];
  it('orders by points and computes W/D/L', () => {
    const rows = computeGroupStandings(matches, 'Group 1');
    expect(rows.map((r) => r.sectionId)).toEqual(['Perugia', 'Genova', 'RomaASE1']);
    const perugia = rows[0];
    expect(perugia.points).toBe(10);
    expect(perugia.won).toBe(3);
    expect(perugia.drawn).toBe(1);
    expect(perugia.lost).toBe(0);
  });
});

describe('computeGroupStandings — set-based (no draws)', () => {
  const setMatch = (a: string, b: string, setsA: number, setsB: number): Match => ({
    id: `${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
    status: 'finished', scoreA: 0, scoreB: 0, venue: '', datetime: '', stage: 'Group 1',
    sets: Array.from({ length: setsA }, () => ({ scoreA: 21, scoreB: 10 }))
      .concat(Array.from({ length: setsB }, () => ({ scoreA: 10, scoreB: 21 }))),
  });
  it('counts a set-based win as 3 points, no draws', () => {
    const rows = computeGroupStandings(
      [setMatch('X', 'Y', 2, 0)],
      'Group 1',
      { win: 3, draw: null, statType: 'sets' },
    );
    const x = rows.find((r) => r.sectionId === 'X')!;
    expect(x.points).toBe(3);
    expect(x.won).toBe(1);
    expect(x.setsFor).toBe(2);
    expect(x.setsAgainst).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- groups`
Expected: FAIL — `computeGroupStandings` is not exported.

- [ ] **Step 3: Implement `computeGroupStandings`**

Append to `lib/scoring/groups.ts`:
```ts
import { DEFAULT_CONFIG, type GroupRow, type SportScoringConfig } from './types';

function setsWon(mm: Match): { a: number; b: number } {
  if (!mm.sets || mm.sets.length === 0) return { a: 0, b: 0 };
  let a = 0, b = 0;
  for (const s of mm.sets) { if (s.scoreA > s.scoreB) a++; else if (s.scoreB > s.scoreA) b++; }
  return { a, b };
}

export function computeGroupStandings(
  matches: Match[],
  group: string,
  config: SportScoringConfig = DEFAULT_CONFIG,
): GroupRow[] {
  const rows = new Map<string, GroupRow>();
  const ensure = (id: string): GroupRow => {
    let r = rows.get(id);
    if (!r) {
      r = { sectionId: id, played: 0, won: 0, drawn: 0, lost: 0,
            scoreFor: 0, scoreAgainst: 0, setsFor: 0, setsAgainst: 0, points: 0 };
      rows.set(id, r);
    }
    return r;
  };

  for (const mm of matches) {
    if (!isGroupStage(mm.stage) || groupLabel(mm.stage) !== group) continue;
    if (mm.teamAId && mm.teamAId !== 'BYE') ensure(mm.teamAId);
    if (mm.teamBId && mm.teamBId !== 'BYE') ensure(mm.teamBId);
    if (mm.status !== 'finished') continue;
    if (!mm.teamAId || !mm.teamBId || mm.teamAId === 'BYE' || mm.teamBId === 'BYE') continue;

    const a = ensure(mm.teamAId);
    const b = ensure(mm.teamBId);
    a.played++; b.played++;

    const sets = setsWon(mm);
    a.setsFor += sets.a; a.setsAgainst += sets.b;
    b.setsFor += sets.b; b.setsAgainst += sets.a;
    a.scoreFor += mm.scoreA; a.scoreAgainst += mm.scoreB;
    b.scoreFor += mm.scoreB; b.scoreAgainst += mm.scoreA;

    // Decide result: set-based sports use sets won; others use score.
    let aWins: boolean, bWins: boolean;
    if (config.statType === 'sets') {
      aWins = sets.a > sets.b; bWins = sets.b > sets.a;
    } else {
      aWins = mm.scoreA > mm.scoreB; bWins = mm.scoreB > mm.scoreA;
    }

    if (aWins) { a.won++; a.points += config.win; b.lost++; }
    else if (bWins) { b.won++; b.points += config.win; a.lost++; }
    else if (config.draw !== null) { a.drawn++; b.drawn++; a.points += config.draw; b.points += config.draw; }
    // config.draw === null + equal: impossible per rules; ignore.
  }

  const setBased = config.statType === 'sets';
  return [...rows.values()].sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (setBased) {
      const sd = (y.setsFor - y.setsAgainst) - (x.setsFor - x.setsAgainst);
      if (sd !== 0) return sd;
    }
    const gd = (y.scoreFor - y.scoreAgainst) - (x.scoreFor - x.scoreAgainst);
    if (gd !== 0) return gd;
    if (y.scoreFor !== x.scoreFor) return y.scoreFor - x.scoreFor;
    return x.sectionId.localeCompare(y.sectionId);
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- groups`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/groups.ts lib/scoring/groups.test.ts
git commit -m "feat(scoring): sport-aware group standings (goals/points/sets, no-draw mode)"
```

---

### Task 4: Cross-group overall ranking (PPG)

**Files:**
- Create: `lib/scoring/overall.ts`
- Create: `lib/scoring/overall.test.ts`

**Interfaces:**
- Consumes: `computeGroupStandings`, `getGroupLabels` (Tasks 2–3), `SportScoringConfig`, `GroupRow`.
- Produces:
  - `interface OverallRow extends GroupRow { ppg: number }`
  - `function computeOverallGroupRanking(matches: Match[], config?: SportScoringConfig): OverallRow[]`

Ranking: primary **PPG** = `points / played` (0 if unplayed), then per-game score diff `(scoreFor-scoreAgainst)/played`, then `sectionId`. (See plan note: tie-order between equal-PPG teams to be confirmed against the live sheet before it drives seeding/UI — this rule is the deterministic default.)

- [ ] **Step 1: Write the failing test (real futsal PPG values)**

`lib/scoring/overall.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { computeOverallGroupRanking } from './overall';
import type { Match } from '@/types';

// Two uneven groups: G1 teams play 4, G2 (here 'Group 4') plays 6.
// We assert PPG is the primary sort and is computed per-game.
const fin = (a: string, b: string, sa: number, sb: number, stage: string): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: '', stage,
});

describe('computeOverallGroupRanking', () => {
  it('ranks by points-per-game across uneven groups', () => {
    const matches: Match[] = [
      // LUISS: 2 finished games, 6 pts => PPG 3.0
      fin('LUISS', 'X', 5, 1, 'Group 4'),
      fin('LUISS', 'Y', 4, 2, 'Group 4'),
      // Perugia: 4 finished games, 10 pts => PPG 2.5
      fin('Perugia', 'X', 4, 0, 'Group 1'),
      fin('Perugia', 'Y', 3, 1, 'Group 1'),
      fin('Perugia', 'Z', 2, 2, 'Group 1'),
      fin('Perugia', 'W', 5, 0, 'Group 1'),
    ];
    const rows = computeOverallGroupRanking(matches);
    const luiss = rows.find((r) => r.sectionId === 'LUISS')!;
    const perugia = rows.find((r) => r.sectionId === 'Perugia')!;
    expect(luiss.ppg).toBeCloseTo(3.0, 5);
    expect(perugia.ppg).toBeCloseTo(2.5, 5);
    expect(rows.indexOf(luiss)).toBeLessThan(rows.indexOf(perugia));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- overall`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`lib/scoring/overall.ts`:
```ts
import type { Match } from '@/types';
import { DEFAULT_CONFIG, type GroupRow, type SportScoringConfig } from './types';
import { computeGroupStandings, getGroupLabels } from './groups';

export interface OverallRow extends GroupRow { ppg: number }

export function computeOverallGroupRanking(
  matches: Match[],
  config: SportScoringConfig = DEFAULT_CONFIG,
): OverallRow[] {
  const labels = getGroupLabels(matches);
  const all: OverallRow[] = [];
  for (const label of labels) {
    for (const row of computeGroupStandings(matches, label, config)) {
      all.push({ ...row, ppg: row.played > 0 ? row.points / row.played : 0 });
    }
  }
  return all.sort((x, y) => {
    if (y.ppg !== x.ppg) return y.ppg - x.ppg;
    const xd = x.played > 0 ? (x.scoreFor - x.scoreAgainst) / x.played : 0;
    const yd = y.played > 0 ? (y.scoreFor - y.scoreAgainst) / y.played : 0;
    if (yd !== xd) return yd - xd;
    return x.sectionId.localeCompare(y.sectionId);
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- overall`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/overall.ts lib/scoring/overall.test.ts
git commit -m "feat(scoring): cross-group PPG overall ranking"
```

---

### Task 5: Points table + per-sport award (cascade)

**Files:**
- Create: `lib/scoring/points.ts`
- Create: `lib/scoring/points.test.ts`

**Interfaces:**
- Consumes: `PointsTable`, `DEFAULT_POINTS_TABLE` (Task 1).
- Produces:
  - `function pointsFor(placement: number | undefined, table?: PointsTable): number`
  - `function awardPointsForSport(placements: Map<string, number>, sectionNoId?: (id: string) => string, table?: PointsTable): Map<string, number>`

`awardPointsForSport` keeps the IEG cascade: best team per NO scores; NOs behind a filtered duplicate are promoted by one slot per dropped placement ahead. `sectionNoId` maps a team id to its section/NO id (default identity). This is the logic that makes ESN Roma ASE 1/2/3 collapse to one scoring entry.

- [ ] **Step 1: Write the failing tests (rulebook scenarios + multi-team)**

`lib/scoring/points.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { pointsFor, awardPointsForSport } from './points';

describe('pointsFor', () => {
  it('matches the seed table and returns 0 beyond it', () => {
    expect(pointsFor(1)).toBe(9);
    expect(pointsFor(6)).toBe(1);
    expect(pointsFor(7)).toBe(0);
    expect(pointsFor(undefined)).toBe(0);
  });
  it('honours a custom table', () => {
    expect(pointsFor(1, { 1: 25, 2: 18 })).toBe(25);
  });
});

describe('awardPointsForSport', () => {
  it('no cascade: 6 distinct sections', () => {
    const placements = new Map([['a',1],['b',2],['c',3],['d',4],['e',5],['f',5]]);
    const pts = awardPointsForSport(placements);
    expect([...pts.values()].sort((x,y)=>y-x)).toEqual([9,6,4,3,2,2]);
  });
  it('cascade: same NO at 1st and 2nd promotes the next NO', () => {
    // Roma ASE 1 = 1st, Roma ASE 2 = 2nd, Verona = 3rd -> Verona gets 2nd-slot (6), not 4.
    const placements = new Map([['romaASE1',1],['romaASE2',2],['verona',3]]);
    const noId = (id: string) => id.startsWith('roma') ? 'roma' : id;
    const pts = awardPointsForSport(placements, noId);
    expect(pts.get('romaASE1')).toBe(9);
    expect(pts.get('verona')).toBe(6);
    expect(pts.has('romaASE2')).toBe(false); // filtered: not the best Roma team
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- points`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement (port from `lib/iegPoints.ts`, add table param)**

`lib/scoring/points.ts`:
```ts
import { DEFAULT_POINTS_TABLE, type PointsTable } from './types';

export function pointsFor(placement: number | undefined, table: PointsTable = DEFAULT_POINTS_TABLE): number {
  if (!placement) return 0;
  return table[placement] ?? 0;
}

export function awardPointsForSport(
  placements: Map<string, number>,
  sectionNoId: (sectionId: string) => string = (s) => s,
  table: PointsTable = DEFAULT_POINTS_TABLE,
): Map<string, number> {
  const byNo = new Map<string, { sectionId: string; placement: number }>();
  for (const [sectionId, placement] of placements) {
    const noId = sectionNoId(sectionId);
    const cur = byNo.get(noId);
    if (!cur || placement < cur.placement) byNo.set(noId, { sectionId, placement });
  }
  const survivors = new Set([...byNo.values()].map((v) => v.sectionId));
  const droppedPlacements = [...placements.entries()]
    .filter(([sid]) => !survivors.has(sid))
    .map(([, p]) => p);

  const result = new Map<string, number>();
  for (const { sectionId, placement } of byNo.values()) {
    const droppedAhead = droppedPlacements.filter((p) => p < placement).length;
    result.set(sectionId, pointsFor(placement - droppedAhead, table));
  }
  return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- points`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/points.ts lib/scoring/points.test.ts
git commit -m "feat(scoring): configurable points table + section cascade"
```

---

### Task 6: Placement derivation for N groups + playoff

**Files:**
- Create: `lib/scoring/placements.ts`
- Create: `lib/scoring/placements.test.ts`

**Interfaces:**
- Consumes: `stageType`, `getGroupLabels`, `computeGroupStandings` (Tasks 2–3), `SportScoringConfig`.
- Produces: `function derivePlacements(matches: Match[], participatingSectionIds: string[], config?: SportScoringConfig): Map<string, number>`

Rules (generalized from IEG, made deterministic across N groups and unified so app and function agree):
- 1st/2nd from finished `F`; 3rd/4th from finished `3rd`.
- If `3rd` not finished but both `SF`s finished, **both SF losers share 3** (this is the IEG-function behaviour — adopt it as the single canonical rule, resolving the drift).
- Group-eliminated teams (in no `QF`/`SF`/`F`/`3rd` match): ranked after 4 by their **overall PPG position** among eliminated teams, all sharing nothing finer than the rulebook requires — concretely, every eliminated team gets `placement = 5` (rulebook allows a shortened table; finer splits across uneven groups are unreliable). Teams reaching `QF` but not `SF` get `placement = 5` as well unless a finer rule is supplied (Phase 2, once bracket pairings are known).

- [ ] **Step 1: Write the failing tests**

`lib/scoring/placements.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { derivePlacements } from './placements';
import type { Match } from '@/types';

const mt = (stage: string, a: string, b: string, sa: number, sb: number, status: Match['status'] = 'finished'): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('derivePlacements', () => {
  it('assigns 1-4 from final and 3rd-place match', () => {
    const matches = [
      mt('SF', 'w1', 'l1', 2, 1), mt('SF', 'w2', 'l2', 3, 0),
      mt('F', 'w1', 'w2', 1, 0), mt('3rd', 'l1', 'l2', 2, 2 + 1),
    ];
    const p = derivePlacements(matches, ['w1', 'w2', 'l1', 'l2']);
    expect(p.get('w1')).toBe(1);
    expect(p.get('w2')).toBe(2);
    expect(p.get('l2')).toBe(3);
    expect(p.get('l1')).toBe(4);
  });

  it('shares 3rd between SF losers when 3rd-place match unfinished', () => {
    const matches = [
      mt('SF', 'w1', 'l1', 2, 1), mt('SF', 'w2', 'l2', 3, 0),
      mt('F', 'w1', 'w2', 0, 0, 'upcoming'),
    ];
    const p = derivePlacements(matches, ['w1', 'w2', 'l1', 'l2']);
    expect(p.get('l1')).toBe(3);
    expect(p.get('l2')).toBe(3);
  });

  it('group-eliminated teams get 5 across N groups', () => {
    const matches = [
      mt('Group 1', 'a', 'b', 3, 0), mt('Group 2', 'c', 'd', 3, 0),
      mt('SF', 'a', 'c', 1, 0), mt('SF', 'x', 'y', 1, 0),
    ];
    const p = derivePlacements(matches, ['a','b','c','d','x','y']);
    expect(p.get('b')).toBe(5);
    expect(p.get('d')).toBe(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- placements`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`lib/scoring/placements.ts`:
```ts
import type { Match } from '@/types';
import { DEFAULT_CONFIG, type SportScoringConfig } from './types';
import { stageType } from './groups';

export function derivePlacements(
  matches: Match[],
  participatingSectionIds: string[],
  _config: SportScoringConfig = DEFAULT_CONFIG,
): Map<string, number> {
  const placements = new Map<string, number>();
  const decisive = (mm: Match) =>
    mm.status === 'finished' && mm.teamAId !== 'BYE' && mm.teamBId !== 'BYE' && mm.scoreA !== mm.scoreB;

  const f = matches.find((mm) => stageType(mm.stage) === 'F' && decisive(mm));
  if (f) {
    const win = f.scoreA > f.scoreB ? f.teamAId : f.teamBId;
    const los = f.scoreA > f.scoreB ? f.teamBId : f.teamAId;
    placements.set(win, 1); placements.set(los, 2);
  }

  const third = matches.find((mm) => stageType(mm.stage) === '3rd' && decisive(mm));
  if (third) {
    const win = third.scoreA > third.scoreB ? third.teamAId : third.teamBId;
    const los = third.scoreA > third.scoreB ? third.teamBId : third.teamAId;
    if (!placements.has(win)) placements.set(win, 3);
    if (!placements.has(los)) placements.set(los, 4);
  } else {
    // Canonical rule (resolves IEG drift): SF losers share 3 transiently.
    for (const sf of matches.filter((mm) => stageType(mm.stage) === 'SF' && decisive(mm))) {
      const los = sf.scoreA > sf.scoreB ? sf.teamBId : sf.teamAId;
      if (!placements.has(los)) placements.set(los, 3);
    }
  }

  // Everyone in a knockout match is accounted for above (or still alive). The rest
  // (group-eliminated, or out before SF) get 5 once any SF has real teams.
  const knockoutStarted = matches.some(
    (mm) => stageType(mm.stage) === 'SF' &&
      mm.teamAId && mm.teamAId !== 'BYE' && mm.teamAId !== 'TBD' &&
      mm.teamBId && mm.teamBId !== 'BYE' && mm.teamBId !== 'TBD',
  );
  if (knockoutStarted) {
    const inKnockouts = new Set<string>();
    for (const mm of matches) {
      const t = stageType(mm.stage);
      if (t === 'QF' || t === 'SF' || t === 'F' || t === '3rd') {
        if (mm.teamAId && mm.teamAId !== 'BYE') inKnockouts.add(mm.teamAId);
        if (mm.teamBId && mm.teamBId !== 'BYE') inKnockouts.add(mm.teamBId);
      }
    }
    for (const sid of participatingSectionIds) {
      if (!placements.has(sid) && !inKnockouts.has(sid)) placements.set(sid, 5);
    }
  }

  return placements;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- placements`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/scoring/placements.ts lib/scoring/placements.test.ts
git commit -m "feat(scoring): N-group placement derivation, single canonical 3rd-place rule"
```

---

### Task 7: Barrel + migrate `lib/iegPoints.ts` to a shim

**Files:**
- Create: `lib/scoring/index.ts`
- Modify: `lib/iegPoints.ts`

**Interfaces:**
- Produces: `lib/scoring/index.ts` re-exports everything from `types`, `groups`, `overall`, `points`, `placements`.

Note: `computeSFSeedings` / `computeFinalSeedings` (knockout auto-assign) are **not** part of this phase — they need the real bracket pairings (Phase 2). Keep them where they are (`lib/iegPoints.ts` / functions) untouched for now so the running app keeps auto-assigning. The shim must therefore re-export the new engine **and** retain the existing seeding functions.

- [ ] **Step 1: Write the barrel**

`lib/scoring/index.ts`:
```ts
export * from './types';
export * from './groups';
export * from './overall';
export * from './points';
export * from './placements';
```

- [ ] **Step 2: Turn `lib/iegPoints.ts` into a shim**

Replace the duplicated `pointsFor` / `IEG_POINTS_TABLE` / `stageType` / `isGroupStage` / `groupLabel` / `getGroupLabels` / `computeGroupStandings` / `GroupRow` / `derivePlacements` / `awardPointsForSport` definitions with re-exports from `@/lib/scoring`. **Keep** `computeSFSeedings`, `computeFinalSeedings`, `isRealTeam`, `GROUP_MATCH_POINTS`, `IEG_POINTS_TABLE` (alias to `DEFAULT_POINTS_TABLE`) so existing importers (`lib/firestore.ts`, `lib/standings.ts`) compile unchanged.

```ts
// Compatibility shim. Canonical engine lives in lib/scoring/.
// ponytail: shim kept so existing imports don't churn; delete once callers migrate.
export {
  pointsFor, awardPointsForSport,
  stageType, isGroupStage, groupLabel, getGroupLabels,
  computeGroupStandings, derivePlacements,
  computeOverallGroupRanking,
} from '@/lib/scoring';
export type { GroupRow, StageType, SportScoringConfig, PointsTable } from '@/lib/scoring';
import { DEFAULT_POINTS_TABLE } from '@/lib/scoring';

export const IEG_POINTS_TABLE = DEFAULT_POINTS_TABLE;
export const GROUP_MATCH_POINTS = { win: 3, draw: 1, loss: 0 } as const;

// Knockout seeding stays here until Phase 2 (needs real bracket pairings).
import type { Match } from '@/types';
import { stageType as _stageType, getGroupLabels as _gl, computeGroupStandings as _cgs } from '@/lib/scoring';

export function isRealTeam(id: string | undefined): boolean {
  if (!id) return false;
  return id !== 'TBD' && id !== 'BYE' && !id.startsWith('slot-');
}
// ... (paste the existing computeSFSeedings and computeFinalSeedings bodies verbatim,
//      swapping their internal stageType/getGroupLabels/computeGroupStandings calls to
//      the imported _stageType/_gl/_cgs). Do not change their logic.
```

- [ ] **Step 3: Typecheck + run full suite + build**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: tsc clean; all scoring tests PASS; Next build succeeds.

- [ ] **Step 4: Commit**

```bash
git add lib/scoring/index.ts lib/iegPoints.ts
git commit -m "refactor(scoring): route lib/iegPoints through shared engine (shim)"
```

---

### Task 8: Cloud Function consumes the shared engine (kill the duplicate)

**Files:**
- Create: `functions/scripts/sync-shared.mjs`
- Modify: `functions/package.json`
- Modify: `functions/src/index.ts`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: the compiled shared engine under `functions/src/_shared/` (synced copy of `lib/scoring/`).

- [ ] **Step 1: Write the sync script**

`functions/scripts/sync-shared.mjs`:
```js
// Copies the canonical pure engine from ../lib/scoring into src/_shared so the
// Firebase deploy bundle is self-contained. Run before tsc. Do not edit _shared.
import { cp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../lib/scoring');
const dest = resolve(here, '../src/_shared');
await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
await cp(src, dest, { recursive: true, filter: (p) => !p.endsWith('.test.ts') });
console.log('synced lib/scoring -> functions/src/_shared');
```

- [ ] **Step 2: Wire prebuild + fix the engine's `@/types` import for functions**

The engine imports `@/types`. Functions have no `@` alias. Two-line fix: the synced copy must resolve types locally. Add a `_shared/types-shim.d.ts` mapping or, simpler, have the engine import types relatively. **Decision:** change engine files to import match/stage types from a local `lib/scoring/_match-types.ts` (a 15-line copy of the `Match`/`ScoreSet`/`MatchStage` shapes the engine needs), not from `@/types`. Update Tasks 2–6 imports accordingly during this step (search/replace `from '@/types'` → `from './_match-types'` inside `lib/scoring/`).

`lib/scoring/_match-types.ts`:
```ts
// Minimal structural types the pure engine needs, so it has zero app/build coupling.
export type MatchStatus = 'upcoming' | 'live' | 'finished';
export type MatchStage = string;
export interface ScoreSet { scoreA: number; scoreB: number }
export interface Match {
  id: string; editionId: string; sportId: string;
  teamAId: string; teamBId: string; status: MatchStatus;
  scoreA: number; scoreB: number; sets?: ScoreSet[];
  venue: string; datetime: string; stage: MatchStage;
}
```
(The app's `@/types` `Match` is structurally compatible, so app callers still pass their `Match`.)

In `functions/package.json` set:
```json
"scripts": { "build": "node scripts/sync-shared.mjs && tsc", "serve": "npm run build && firebase emulators:start --only functions" }
```

- [ ] **Step 3: Replace the inlined engine in `functions/src/index.ts`**

Delete the hand-copied `pointsFor`, `stageType`, `derivePlacements`, `awardPointsForSport`, `getGroupLabels`, `computeGroupStandings`, `computeStandings` blocks. Import from the synced copy:
```ts
import {
  computeGroupStandings, derivePlacements, awardPointsForSport, getGroupLabels, stageType,
} from './_shared';
```
Rebuild the function's `computeStandings` + `autoAssignEditionKnockouts` to call the shared functions (keep the seeding helpers — `computeSFSeedings`/`computeFinalSeedings` — copied locally for now, identical to lib, since they're Phase-2 work). The standings/placement path now has a single source of truth.

- [ ] **Step 4: Add `.gitignore` entry**

Append to `.gitignore`:
```
functions/src/_shared/
```

- [ ] **Step 5: Build the functions package**

Run: `cd functions && npm run build`
Expected: sync logs, then `tsc` compiles with no errors; `functions/lib/` produced.

- [ ] **Step 6: Verify the drift is gone (cross-check test)**

Create `lib/scoring/placements.parity.test.ts` asserting the SF-loser-shares-3 behaviour is present (it now is, in one place):
```ts
import { describe, it, expect } from 'vitest';
import { derivePlacements } from './placements';
import type { Match } from './_match-types';
const mt = (stage: string, a: string, b: string, sa: number, sb: number): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});
it('single canonical rule: SF losers share 3 when no 3rd match', () => {
  const p = derivePlacements([mt('SF','w1','l1',2,1), mt('SF','w2','l2',3,0)], ['w1','w2','l1','l2']);
  expect(p.get('l1')).toBe(3);
  expect(p.get('l2')).toBe(3);
});
```
Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add functions/scripts/sync-shared.mjs functions/package.json functions/src/index.ts .gitignore lib/scoring
git commit -m "refactor(functions): consume shared engine, delete duplicated logic (fixes drift)"
```

---

## Self-Review

- **Spec coverage:** §4 shared module → Tasks 7–8. N groups → Tasks 3,4,6. PPG → Task 4. Sport stats / no-draw → Task 3. Section cascade + admin table → Task 5. Drift fix → Tasks 6–8. Doc drift (§7.2), Team/Section split (§3), branding (§6), bracket seeding (§5) are **Phase 2/3**, not here — correctly out of this plan's scope.
- **Placeholder scan:** one intentional verbatim-paste instruction in Task 7 Step 2 (existing seeding bodies) and Task 8 Step 3 — these reference real existing code, not TODOs.
- **Type consistency:** `GroupRow`, `SportScoringConfig`, `PointsTable`, `OverallRow`, `StageType` defined in Task 1/4 and used consistently. Engine imports switch from `@/types` to `./_match-types` in Task 8 Step 2 (the one place coupling is removed) — Tasks 2–6 must be updated there; this is called out explicitly.

## Open item to confirm during execution

- Cross-group overall tie-order (Task 4) uses PPG → per-game diff → name. The live sheet's equal-PPG ordering doesn't match a single obvious key; **confirm the sheet's actual formula** before this ranking drives QF seeding or public display (Phase 2/3). Until then it only affects an informational list.
