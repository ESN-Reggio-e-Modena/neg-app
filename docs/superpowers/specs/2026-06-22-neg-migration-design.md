# IEG → NEG 2026 Migration — Design

*Date: 2026-06-22 · Stack: Next.js (App Router) + Firebase (Firestore, Auth, Cloud Functions)*

## 1. Goal

Convert the ESN Porto **International Erasmus Games (IEG)** app into ESN Italy's
**National Erasmus Games (NEG) 2026 — Cesenatico** live scoreboard + tournament
display. Approach (chosen): **generalize the existing engine in place** and rename,
rather than rewrite. Fix the bugs found along the way.

The app is the public live scoreboard linked from the NEG Survival Guide: it shows
group standings, brackets, live matches, per-sport and overall rankings, updated in
real time, plus a rulebook link. A single admin enters results.

## 2. What the real data requires (from the 4 tournament sheets)

| Sport | Groups (sizes) | Teams | Group points | Overall sort |
|---|---|---|---|---|
| Futsal 5v5 | 4 (3/3/3/4) | 13 | W3 / D1 / L0, goal diff | **PPG** |
| Volleyball 6v6 | 3 (4/4/5) | 13 | W3 / L0 (no draw), set+point ratio | **PPG** |
| Street Basket 3v3 | 2 (5/6) | 11 | W3 / L0, point ratio | **PPG** |
| Beach Volley 3v3 | 3 (4/5/5) | 14 | W3 / L0, set+point ratio | **PPG** |

Four model-breaking facts vs. the current IEG code:

1. **N uneven groups (2–4)** — IEG hardcodes 1-or-2 (`advancePerGroup = ceil(4/groupCount)`).
2. **Overall group-phase ranking by points-per-game (PPG)** — groups play different
   game counts, so raw points aren't comparable. IEG has no PPG concept.
3. **Sections field multiple teams** (ESN Roma ASE 1/2/3, Napoli 1/2, Bologna 1/2,
   Padova 1/2, Trento 1/2). The IEG "NO cascade" (best-team-per-section), currently
   dormant, becomes load-bearing.
4. **Sport-specific stats**: volley/beach are set-based with point ratios (no draws);
   futsal is goal-based with draws; basket is point-based. IEG's single
   `scoreA/scoreB + goal-diff` is too thin.

Knockout (futsal, representative): **group → pre-playoff play-in → quarter-finals
(top seeds direct) → semi-finals → Final + 3rd-place**. Volleyball/beach: group → QF
→ SF → Final. The rulebook's "winner/loser bracket" = championship path + 3rd-place path.

## 3. Data model changes (`types/index.ts`)

- **`Sport` gains a config block** instead of the single `format: 'group-knockout'`:
  - `groups: string[]` — group labels (admin-defined, any count).
  - `scoring: { win: number; draw: number | null }` — `draw: null` ⇒ draws impossible
    (volley/beach).
  - `statType: 'goals' | 'points' | 'sets'` — drives which tiebreaker stats and which
    score-entry UI to show.
  - `advancing: number` — teams advancing from group phase to playoffs (default derived,
    overridable).
- **`Team` becomes distinct from `Section`.** A `Section` (e.g. ESN Roma ASE) may own
  several `Team`s (`ESN Roma ASE 1/2/3`). Matches reference `teamId`. Overall NEG points
  aggregate to the **Section** via the existing best-team-per-NO cascade.
  - Minimal change: keep the `Section` collection as today, add `noId` (section/NO id)
    + display suffix to each competing entry. The cascade function already accepts a
    `sectionNoId` mapper — we just supply a real one.
- **`Match`**: `sets?: ScoreSet[]` already exists; formalize per-set entry for
  set-based sports. `stage` vocabulary extended (see §5).
- **`PointsTable`** (new, admin-editable): `{ [placement: number]: number }`, stored per
  edition, seeded with IEG's 9/6/4/3/2/1 until ESN Italy finalizes.

## 4. Scoring engine — one shared, config-driven module

Today the engine exists **twice**: `lib/iegPoints.ts` (client) and a hand-copied mirror
in `functions/src/index.ts`. They have **already drifted** (the Cloud Function gives SF
losers a transient 3rd place; the lib does not). This is the central bug.

- **Extract the pure engine into a single shared TypeScript module** consumed by both
  the Next.js app and the Cloud Function (shared package or a path import compiled into
  the functions build). One source of truth; the drift bug disappears by construction.
- **Generalize the functions**, keeping signatures stable where possible:
  - `computeGroupStandings(matches, group, sportConfig)` — returns sport-aware stats
    (goals vs points vs sets; ratio columns) and applies the right tiebreaker chain.
  - `computeOverallGroupRanking(...)` — **new**: ranks all teams across uneven groups by
    **PPG** (and ratio tiebreakers), matching the sheets' "Overall Standings" tab.
  - `derivePlacements(...)` — generalized to **N groups** and the playoff shape
    (play-in → QF → SF → F + 3rd), removing the `≤2 groups` assumptions.
  - `awardPointsForSport(placements, sectionNoId, pointsTable)` — unchanged logic, now
    fed a **real** `sectionNoId` (multi-team sections) and the **admin points table**.
- **Tiebreakers** per sheets: group → points, then sport-specific diff/ratio; overall →
  PPG, then ratio. Deterministic name fallback last.

## 5. Knockout / bracket model

- **Stage vocabulary** extended and kept as controlled strings:
  `Group X`, `PI` (pre-playoff play-in), `QF`, `SF`, `F`, `3rd`.
- **Seeding is config-driven**, derived once a stage's feeder matches finish — same
  auto-assign pattern as today (`autoAssignKnockoutTeams`), generalized to the new
  stages. Exact per-sport pairing rules will be confirmed against the remaining sheet
  tabs during implementation (see §8); the structure above is fixed.
- Public bracket view renders QF/SF/F/3rd; group view renders the N group tables with
  sport-specific columns.

## 6. Branding / content shift (IEG → NEG)

- Rename IEG→NEG across copy, routes, and the points module (`iegPoints` → `points` or
  `negPoints`). Update `RULES.md` / `PLAN.md`; fix the **doc drift** (`RULES.md §8`
  points at `results/`+`standings/` routes that don't exist — real routes are `overall/`
  + `sports/[sportId]/`).
- NEG 2026 visual identity from the Survival Guide: neon/pixel logo, ESN palette,
  Cesenatico venues (EuroCamp, Pala Cesenatico, Centro Sportivo Ponente Ghezzi).
- 4 sports seeded (futsal, volleyball, street basket, beach volley) with their group
  configs. Seed data (`lib/seed.ts`) rebuilt from the real sheets.
- English-only stays (per PLAN.md), sections are Italian ESN sections.

## 7. Bugs fixed as part of this work

1. **Engine drift** (functions vs lib) — eliminated by the shared module (§4).
2. **Doc drift** — `RULES.md`/`PLAN.md` references corrected.
3. **`advancePerGroup` / placement derivation** assuming ≤2 groups — generalized (§4).
4. Any further bugs found during the engine refactor get logged and fixed with tests.

## 8. Phasing

- **Phase 1 — Engine.** Shared module + generalization (N groups, PPG, sport stats,
  real section cascade, admin points table) with unit tests against the real sheet
  numbers. Kills the drift bug. *No UI change yet.*
- **Phase 2 — Data model & admin.** `Team`/`Section` split, sport config block, points
  table editor, score entry per `statType`. Reseed from sheets.
- **Phase 3 — Public UI & branding.** NEG identity, 4 sports, N-group tables, bracket
  view, Cesenatico content, doc fixes.
- **Phase 4 — Polish.** Live mode, mobile QA, deploy.

Each phase is its own implementation plan.

## 9. Out of scope / deferred

- **Exact per-sport knockout seeding rules** — pulled from the remaining sheet tabs at
  the start of Phase 2 (structure is fixed; only pairings are TBD).
- **Official NEG overall points table** — admin-configurable, IEG values as placeholder
  until the ESN Italy "Sports Handbook" lands.
- Participant registration, ticketing, athletics (unchanged from IEG non-goals).
- Social-programme / logistics pages from the Survival Guide — not in this scope unless
  requested.

## 10. Notes

- Repo is **not under git** — cannot commit the spec; tracked as a file only. Recommend
  `git init` before Phase 1 so the refactor is reviewable.
- Firestore security rules + Cloud Function deploy config carry over unchanged.
