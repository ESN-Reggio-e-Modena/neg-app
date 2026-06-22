# NEG Finalize — Layout, Full Rebrand, Modularity, Deploy & Test

**Date:** 2026-06-22
**Status:** Approved (design)
**Branch:** `phase4-neg-finalize`

## Goal

Finish the IEG → NEG migration: review/fix the layout with `impeccable`, remove
**every** International Erasmus Games reference, make the app fully
admin-UI-configurable for a new year (no per-year code), clean up dead code,
deploy to Firebase Hosting (static export, free tier), and test all admin
operations + user interactions via Chrome DevTools MCP.

## Decisions (locked with the user)

- **Deploy:** static export (`output:'export'`) → Firebase Hosting on the free
  Spark plan. Functions auto-recompute would need Blaze — flag, don't force.
- **Modularity:** admin-UI-driven. No per-year code/config files. Everything a
  year changes (sports, sections/teams, rules, points table, venues, edition
  meta, branding copy) must be editable in the admin and stored in Firestore.
  `lib/seed.ts` is reduced to a clearly-labeled one-click bootstrap (demo data).
- **Testing:** Chrome DevTools MCP (`chrome-devtools-mcp`). May require a `/mcp`
  reconnect before its tools are callable.

## Workstreams (each independently shippable)

### A — Layout review/fix (impeccable)
Install impeccable (`npx impeccable install`), `init` with NEG brand context
(neon/pixel, Cesenatico; colors/typography already in `globals.css`). Run
`audit`/`critique` on home, sport page, overall, schedule, admin. Fix flagged
issues (spacing, hierarchy, contrast, bracket/podium polish). **Visual fixes
only — no new features.**

### B — De-IEG rebrand (remove ALL IEG references)
- Rename CSS tokens `--ieg-*` → `--neg-*` (526 occurrences; mechanical
  find/replace across `.css`/`.tsx`). Verify build after.
- Strip remaining "International"/"Porto"/"Douro"/"IEG" copy in components,
  admin pages, README/PLAN/RULES.
- Delete `lib/iegPoints.ts` shim; repoint importers at `@/lib/scoring`.
- `package.json` name `ieg-scaffold` → `neg-app`.

### C — Modularity = admin-UI-driven (no per-year code)
Audit that every yearly-variable thing is admin-editable. Known-good: sports
config, sections/teams, points table. **Gaps to close** (move hardcoded
component values into the edition doc + an admin field): venues, organizers/
staff, partners, edition meta (name/tagline/dates/location). `lib/seed.ts`
becomes a labeled bootstrap, not source of truth. Document the "set up a new
year" flow in README.

### D — Dead-code cleanup
Drop unused deps `@supabase/supabase-js` + `react-countdown`. Delete unreferenced
`games_schedule.json`, root `IEG Rulebook 2025-12-14.pdf`, and the 4
`public/rules/IEG*.pdf` (superseded by `NEG 2026 Rulebook.pdf`). Sweep
unreachable components/exports found during the work. `lib/standings.ts` stays
(still imported by admin).

### E — Deploy (static export → Firebase Hosting, free)
- `next.config`: `output:'export'`, `images:{unoptimized:true}`.
- Split `app/(public)/sports/[sportId]/page.tsx` → server wrapper exporting
  `generateStaticParams` (over the canonical sport slugs) + the existing client
  inner component.
- `firebase.json`: add `hosting:{public:'out', ignore:[...]}`. `.firebaserc` →
  `neg-app-test`.
- `firebase deploy --only hosting`. Rules already deployed.
- **Trade-off (documented):** static export bakes sport routes at build → a new
  sport added via admin needs a rebuild+redeploy. Acceptable for a yearly event.
- Functions deploy (auto-recompute) needs Blaze — flag for the user.

### F — Test via Chrome DevTools MCP
Install `chrome-devtools-mcp`; reconnect if needed. Drive **all admin ops**:
login, create/edit sport, sections/teams, matches incl. set-score entry, draw,
standings recompute, edition. And **all user flows**: home, sport page
(standings/bracket/podium), overall, schedule, organizers. Report results.

## Execution

superpowers `writing-plans` → `subagent-driven-development` (per-task
implementer + reviewer; opus final whole-branch review). B/D mechanical (haiku);
C/E integration (sonnet); A/F interactive (driven by the main agent).

## Out of scope
- Renaming the repo folder (`IEG_APP`).
- Functions deploy / Blaze upgrade (flagged, user decides).
- New features beyond visual polish.
