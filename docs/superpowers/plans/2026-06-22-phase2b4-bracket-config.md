# Phase 2b-4 — N-Round Bracket + Per-Sport Config Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** Show the full NEG knockout bracket (play-in → quarter-finals → semi-finals → final + 3rd place, set-aware) on the public sport page, and let the OC edit a sport's full config (groups, scoring, statType, advancing) in the admin.

**Architecture:** Replace the binary-tree `react-tournament-bracket` (which only renders SF→F) with a simple custom stage-column bracket built from the matches by stage — naturally handles any rounds present and set-aware scores via `matchOutcome`. The admin sports form gains config inputs that load/save the new `Sport` fields.

**Tech Stack:** TypeScript, vitest, Next.js 16, React 19, Firebase. **Removes** the `react-tournament-bracket` dependency.

## Global Constraints
- App is runnable + verifiable (`.env.local` → `neg-app-test`, Firestore open test mode). UI tasks pass `tsc`/`build`/`tests`; controller screenshots the bracket. **Admin pages need Firebase Auth (not enabled in the test project), so the admin config editor (Task 2) is build/review-verified only** — flag for the user to QA after enabling Auth.
- Engine stays pure; no new deps. English-only. Frequent commits.
- Don't touch branding beyond the one modal prose line named in Task 2.

## File Structure
- `app/(public)/sports/[sportId]/page.tsx` — custom bracket (replace `buildBracket`/`Bracket`), memoize `config`.
- `package.json` — drop `react-tournament-bracket`.
- `app/admin/sports/page.tsx` — config editor inputs + modal prose fix.

---

### Task 1: Custom N-round bracket on the sport page

**Files:** Modify `app/(public)/sports/[sportId]/page.tsx`, `package.json`.

Context: `buildBracket(...)` builds a `react-tournament-bracket` `Game` from only `SF`+`F`; `BracketTab` renders `<Bracket game=... />` (dynamic import, ssr:false) plus a separate 3rd-place panel. QF and PI matches never appear. `matchOutcome(match, statType)` gives `{aDisplay,bDisplay,aWon,bWon,decided}`. `stageType(stage)` → `'PI'|'QF'|'SF'|'F'|'3rd'|...`. `sectionMap: Map<string,Section>` resolves team names/flags; team ids `'TBD'`/`'BYE'` render as placeholders.

Requirements:
1. Delete `buildBracket` and the `react-tournament-bracket` import + the `dynamic` `Bracket` import. Remove `react-tournament-bracket` from `package.json` dependencies (and run `npm install` to update the lockfile).
2. New `BracketTab` renders a **stage-column layout**, left→right, including only the rounds that have matches, in this order: `PI` (label "Play-in"), `QF` ("Quarter-finals"), `SF` ("Semi-finals"), `F` ("Final"), `3rd` ("3rd place"). Final + 3rd may share the last column (Final on top, 3rd below).
3. Each match renders a small card with two rows (team A, team B). For each team: flag (reuse the existing flag rendering used by MatchRow, e.g. `emojiToIso`/flag-icon) + section name (or "TBD"/"BYE"), and the score from `matchOutcome(match, config.statType)` — `aDisplay`/`bDisplay` (set counts for set sports). Bold/emphasize the winner row when `decided` (use `aWon`/`bWon`). Upcoming/TBD matches show "vs" / no scores.
4. Layout: a horizontally-scrollable flex row of columns; each column a vertical stack of match cards with a column heading. Follow the file's existing card/spacing styling (`var(--ieg-*)` tokens). Keep it simple — no connector lines required (columns + headings are enough); a thin left border or arrow between columns is optional polish.
5. If there are zero knockout matches (only group stage), keep the existing empty state ("Bracket not ready …").
6. Memoize `config`: change `const config = sport ? sportConfigOf(sport) : ...` (wherever it's computed at page scope) to `const config = useMemo(() => (sport ? sportConfigOf(sport) : DEFAULT_CONFIG), [sport])` (import `useMemo` if needed, `DEFAULT_CONFIG` from `@/lib/scoring`), so the `advancing` memo caches. Keep behavior identical.
7. No other changes (no branding/PDF/copy edits here).

- [ ] **Step 1:** Read the file fully. Implement the custom bracket + config memo; drop the dep.
- [ ] **Step 2:** `npm install` (updates lockfile after removing the dep). Then `npx tsc --noEmit && npm test && npm run build` → clean / 32 pass / build fully succeeds (15 pages).
- [ ] **Step 3:** Self-review (QF/PI/SF/F/3rd all render when present; set sports show set scores; winners emphasized; empty state preserved; no `react-tournament-bracket` refs remain; config memoized).
- [ ] **Step 4: Commit** — `feat(public): custom N-round bracket (PI/QF/SF/F/3rd), drop react-tournament-bracket`

---

### Task 2: Admin per-sport config editor

**Files:** Modify `app/admin/sports/page.tsx`.

Context: `FormState = { name, icon }`; `openEdit` loads only name/icon; `handleSave` preserves existing config or uses defaults. The modal has prose "Scoring follows the NEG 2026 Rulebook … (1st = 9, 2nd = 6, 3rd = 4, 4th = 3, 5th = 2, 6th = 1)." which now contradicts the editable points table.

Requirements:
1. Extend `FormState` with: `groups: string` (newline- or comma-separated labels, edited as a textarea — store/parse to `string[]`), `statType: 'goals'|'points'|'sets'`, `win: number`, `draw: number | null` (a checkbox "Draws allowed" toggling between a number input and `null`), `advancing: number`.
2. `BLANK_FORM`: `groups: 'Group 1'`, `statType: 'goals'`, `win: 3`, `draw: 1`, `advancing: 4` (current new-sport defaults).
3. `openEdit(s)`: load `groups: s.groups.join('\n')`, `statType: s.statType`, `win: s.scoring.win`, `draw: s.scoring.draw`, `advancing: s.advancing` (plus name/icon).
4. The modal form: add inputs — a textarea for group labels (one per line; parse by splitting on newlines/commas, trim, drop empties), a `statType` `<select>` (goals/points/sets), a number input for win points, a "Draws allowed" checkbox + (when checked) a draw-points number input (when unchecked, `draw=null`), and an advancing number input. Follow the existing form styling.
5. `handleSave`: build `groups` (parsed array; default `['Group 1']` if empty), `scoring: { win, draw }`, `statType`, `advancing` from the form (no longer "preserve existing" — the form now is the source of truth for both create and edit). Validate: at least one group; `win`/`advancing` are positive integers; if draws allowed, `draw` is a non-negative integer.
6. Replace the static "(1st = 9, 2nd = 6, …)" prose in the modal: drop the parenthetical hardcoded values and reference the editable points table instead, e.g. "Scoring follows the NEG 2026 Rulebook — overall points per placement are set in the editable points table below." (Keep it accurate vs the editable table from Phase 2b-2.)
7. No other changes.

- [ ] **Step 1:** Read the file fully. Implement 1–6.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → clean / pass / build succeeds.
- [ ] **Step 3:** Self-review (create + edit both write the form's full config; statType select + draw toggle work; group textarea parses correctly; prose no longer hardcodes placement points). Note in the report that the admin UI itself needs the user to enable Firebase Auth to exercise at runtime.
- [ ] **Step 4: Commit** — `feat(admin): per-sport config editor (groups, scoring, statType, advancing)`

---

## Self-Review
- Coverage: N-round bracket + memoize → Task 1; config editor + modal prose → Task 2. This clears the Phase 2b-4 backlog (full config editor; bracket viz; memoize config; the modal prose copy).
- Placeholders: UI tasks give precise requirements for large existing files (the documented approach); no code placeholders.
- Types: bracket uses `matchOutcome`/`stageType`/`Section`; form maps to `Sport` (`groups/scoring{win,draw}/statType/advancing`).
- Verification: controller seeds finished knockout matches on the test project and screenshots the bracket (Task 1). Task 2 is build/review-verified; runtime admin QA deferred to the user (Auth not enabled).

## Deferred / user
- Enable Firebase Auth (+ a user) to use the admin UI; deploy `firestore.rules` before production (currently open test mode).
- Asset swaps (logo, partners, volunteer photos, schedule illustration).
- Any remaining IEG-style copy stragglers (spot-check during the bracket QA pass).
