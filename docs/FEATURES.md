# Features → Code

"I need to change this behavior. Where should I look?" — one row per feature.
Entry points are where a change request lands first; tests list what already
guards the behavior.

## Public site (`app/(public)/`, `components/public/`)

| Feature | Entry point | Core logic | Depends on | Tests |
|---|---|---|---|---|
| Home hero / countdown | `components/public/HeroSection.tsx`, `hero/Countdown.tsx` | `getTimeLeft` | `lib/time.ts`, `useCurrentEdition` | `lib/time.test.ts` |
| Live matches strip | `components/public/LiveMatchesSection.tsx` | filter `status === 'live'`, fallback to recent finished | `useEditionData`, `lib/sportTheme.ts`, shared `Flag` | — |
| Sport cards grid | `components/public/SportCards.tsx` | played/live counts per sport | `lib/scoring.getGroupLabels` | — |
| Schedule day groups | `app/(public)/schedule/page.tsx` → `components/public/schedule/` | `computeDayLabel`, event mapping in `helpers.ts` | `useScheduleData` (grouping), `lib/time.parseDateKey` | `components/public/schedule/helpers.test.ts` |
| Per-sport page (tabs) | `app/(public)/sports/[sportId]/page.tsx` → `SportPageClient.tsx` | tab switch; data in `_hooks/useSportData.ts` | `useEditionData`, scoring engine, `sport.helpers.ts` | `sport.helpers.test.ts` |
| ├ Group standings tab | `_components/GroupStandingsTab.tsx` | `computeGroupStandings`, tie-break display helpers | scoring engine, shared `Empty` | via engine tests |
| ├ Bracket tab | `_components/BracketTab.tsx` | SF/F/3rd lookup, `'TBD'`/`'BYE'` rendering | scoring engine (`stageType`), shared `Empty` | via engine tests |
| └ Rules tab | `_components/RulesTab.tsx` | PDF link resolution `getSportRulesPdf` | edition doc | — |
| Overall leaderboard | `app/(public)/overall/page.tsx` | reads saved standings; NEG legend | `subscribeStandings`, shared `Empty` | engine `overall.test.ts` |
| Organizers | `app/(public)/organizers/` | static lists from edition doc | edition doc | — |

## Admin console (`app/admin/`, gated by `app/admin/layout.tsx` auth redirect)

| Feature | Entry point | Core logic | Persistence | Tests |
|---|---|---|---|---|
| Auth gate + shell | `app/admin/layout.tsx`, `login/page.tsx` | redirect when signed out | Firebase Auth | — |
| Dashboard | `app/admin/page.tsx` | status derivation, counters | read-only | — |
| Edition form | `edition/page.tsx`, `_hooks/useEditionForm.ts`, `edition.helpers.ts` | JSON array fields (venues/organizers/partners) validation | `editions/{id}`, sets `settings/current` | `edition.helpers.test.ts` |
| Points table editor | `sports/_components/RulebookReference.tsx` | parse/validate placement→points map | `editions/{id}.pointsTable` | engine `points.test.ts` |
| Sports CRUD | `sports/page.tsx`, `_hooks/useSportsForm.ts`, `sports.helpers.ts` | groups parsing, win/draw points validation | `sports/{id}` | `sports.helpers.test.ts` |
| Sections CRUD | `sections/page.tsx`, `_hooks/useSectionsForm.ts`, `sections.helpers.ts` | sport assignment toggle | `sections/{id}` | — |
| Group draw | `draw/page.tsx`, `_hooks/useDraw.ts`, `_components/DrawSlotGrid.tsx`, `draw.helpers.ts` | slot layout derived from the sport doc's groups + assigned sections (`deriveDrawLayout`); duplicate detection; randomize | `draws/{editionId}` (slot id → section), then rewrites matching placeholder team IDs in matches | `draw.helpers.test.ts` |
| Match scheduling + scores | `matches/page.tsx`, `_hooks/{useMatchesData,useMatchForm,useInlineScore}.ts`, `matches.helpers.ts` | stage vocabulary (`KNOCKOUT_STAGES`), set-score editor, filters | `matches/{id}`, triggers recompute | `matches.helpers.test.ts` |
| Standings admin | `standings/page.tsx`, `standings.helpers.ts` | manual recompute button, per-sport tables | `standings/{editionId}` | `standings.helpers.test.ts` |
| Demo seed | `seed/page.tsx` → `seed/seed.ts` | fictional demo dataset create/wipe; ids scoped to `demo`; sets `settings/current` and fixed `sp-*` sports (refuses ownership collisions) | everything under `demo`, `settings/current` | — |
| Audit log viewer | `audit/page.tsx` | read-only table of latest entries, before/after JSON diff | reads `auditLog` via `getAuditLog(100)` | — |

Every admin mutation above also calls `logAdminAction(...)` after success →
append-only `auditLog/{id}` (see `lib/firestore/audit.ts`).

## Engine & server

| Feature | Owner | Notes | Tests |
|---|---|---|---|
| Match points, group standings, ties | `lib/scoring/groups.ts`, `sets.ts`, `display.ts` | pure; consumed by UI + functions | `groups.test.ts`, `sets.test.ts`, `display.test.ts` |
| Advancement to knockout | `lib/scoring/advance.ts` | distributes `advancing` across groups | `advance.test.ts` |
| SF/F/3rd seeding | `lib/scoring/seedings.ts` | derives knockout pairings; `isRealTeam()` placeholder filter | `seedings.test.ts` |
| Which knockout slots to fill | `lib/scoring/knockouts.ts` (`planKnockoutAssignments`) | pure plan of team-id updates; the Function only writes them | `knockouts.test.ts` |
| Final placements + NEG points | `lib/scoring/placements.ts`, `points.ts`, `noId.ts` | rulebook cascade/tie rules | `placements*.test.ts`, `points.test.ts`, `noId.test.ts` |
| Standings assembly | `lib/scoring/standings.ts`, `overall.ts` | per-sport + overall rows | `standings.test.ts`, `overall.test.ts` |
| Client recompute | `lib/recomputeStandings.ts` | thin save wrapper over the engine | engine logic covered by its tests; wrapper has no dedicated test |
| Server safety net | `functions/src/index.ts` (`onMatchWrite`), `functions/src/recompute.ts` | recomputes standings + writes the knockout plan on any match write | `functions/test/recompute.test.ts` |
| Admin claim tool | `scripts/grant-admin.mjs` | grants/revokes the `admin` custom claim; `--emulator` for local Auth | `lib/grantAdmin.test.ts` (CLI arguments) |

## Cross-cutting

- **Realtime data**: `lib/hooks.ts` `useEditionData` — the single pattern for
  edition-scoped Firestore subscriptions; used everywhere in the UI.
- **Date formatting**: `lib/time.ts` (SSR-safe manual ISO parsing); relative
  "time ago" labels use date-fns' `formatDistanceToNow`.
- **Audit trail**: admin mutations append to `auditLog/{id}` via
  `logAdminAction(...)` (`lib/firestore/audit.ts`) after success — actions:
  create/update/delete/set-current/apply-draw/seed/wipe. Read side:
  `/admin/audit` (one-shot query, no live listener).
- **Domain types**: `types/index.ts`; copied to `functions/src/_shared/domain.ts` by
  `sync-shared.mjs` and imported by `functions/src/index.ts` and `functions/src/recompute.ts`.
- **Console dialogs and notices**: `app/admin/_components/Modal.tsx`,
  `FeedbackProvider.tsx` (`useConfirm`, `useNotify`); tested in `confirmQueue.test.ts`,
  `modal.helpers.test.ts`; rules enforced by `lib/structure.test.ts`.
- **Checks on every change**: `.github/workflows/ci.yml` (lint, typecheck, test, build,
  Functions build and tests, rules on the emulator: `npm run test:rules`,
  accessibility/layout of the built public pages and `/admin/login`:
  `node scripts/a11y-check.mjs`). Details in `docs/QUALITY.md`.
