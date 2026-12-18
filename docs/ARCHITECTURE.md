# Architecture

How this repository is actually put together: modules, boundaries, data flow,
and the decisions behind them.

## Domains

| Domain | Location | Responsibility |
|---|---|---|
| Public site | `app/(public)/`, `components/public/` | Read-only tournament views |
| Admin console | `app/admin/` | Authenticated CRUD over Firestore |
| Scoring engine | `lib/scoring/` | Pure computation: points, standings, advancement, placements |
| Data access | `lib/firestore/` | Every Firestore read/write, one module per collection |
| Cloud Function | `functions/src/index.ts`, `functions/src/recompute.ts` | Server-side standings recompute + knockout assignment safety net |
| Admin claim tooling | `scripts/grant-admin.mjs` | Grants/revokes the `admin` custom claim used by rules |

## Dependency direction

```
app/(public), app/admin, components/public
        │  imports
        ▼
lib/hooks.ts (useEditionData) ── lib/firestore (barrel) ── lib/firebase
        │                              │
        ▼                              ▼
   lib/time.ts, flags.ts,        firestore.rules governs
   sportTheme.ts                 what any client may do
        │
        ▼
   lib/scoring (pure — no I/O, no React)
```

Rules that keep this acyclic and testable:

- `lib/scoring` imports **nothing** from the app. Its sources are copied (tests
  excluded) into `functions/src/_shared/` by `functions/scripts/sync-shared.mjs` so the
  Cloud Function bundle is self-contained; never edit `_shared/` directly.
- `components/` never imports from `app/`. Route-local helpers (`*.helpers.ts`)
  are imported only within their route directory.
- All Firestore access is funnelled through `lib/firestore/index.ts`
  (`@/lib/firestore`). `_client.ts` holds the raw SDK wiring and is private.

## Main flows

### 1. Which edition is live

The singleton doc `settings/current` holds `{ editionId }`.
`EditionProvider` (`lib/edition.tsx`) subscribes to it at the app root and
exposes `{ editionId, edition, loading }` via `useCurrentEdition()`. Every
data subscription in the UI is keyed on that id.

### 2. Public read path (static export + realtime)

`npm run build` produces static HTML (`output: 'export'`). Pages render with
empty data, hydrate in the browser, then subscribe to Firestore through
`useEditionData(editionId, subscribeX, initial)` (`lib/hooks.ts`) — one hook
per collection, guard + unsubscribe + reset handled centrally. Nothing needs a
server at request time; results appear live without redeploying.

### 3. Admin write → recompute → public sees it

1. Admin form hooks (`app/admin/<route>/_hooks/use*.ts`) call a write function
   from `lib/firestore/` (e.g. `saveMatch`).
2. On success they call `logAdminAction(...)` (`lib/firestore/audit.ts`) — a
   best-effort append to `auditLog/{id}` that records who did what.
3. For match writes, the same hook calls `recomputeAndSaveStandings(...)`
   (`lib/recomputeStandings.ts`): engine computes new standings client-side and saves
   them to `standings/{editionId}` so every connected viewer updates instantly.
4. Independently, the `onMatchWrite` Cloud Function calls `recomputeEdition(...)`
   (`functions/src/recompute.ts`) as a safety net: it auto-assigns knockout team
   IDs once inputs are decided (`planKnockoutAssignments`) and recomputes standings.
   `functions/test/recompute.test.ts` covers it with an in-memory Firestore fake.

### 4. Group draw

Admin draw page derives each sport's slot layout from edition data — group
labels from the sport doc, seat counts from sections assigned to that sport
(`deriveDrawLayout` in `app/admin/draw/draw.helpers.ts`) — and edits a
slot→section map (`draws/{editionId}`, typed `DrawMap`). *Applying* the draw
replaces any team ID matching a draw-map key, which is how `slot-*`
placeholders (from pre-draw or imported datasets) become real sections. Before scores exist, knockout matches hold `'TBD'`; the engine
seeds SF/F/3rd as results come in.

## Shared infrastructure

- `lib/firebase.ts` — Firebase app singleton; exports `db`, `auth`.
- `lib/hooks.ts` — `useEditionData`: the single pattern for edition-scoped
  realtime subscriptions.
- `lib/auth.tsx` — `AuthProvider` / `useAuth()`; admin layout redirects to
  `/admin/login` when signed out.
- `lib/siteConfig.ts` — the one place for site-wide constants and edition fallbacks
  (`SITE`, `editionTitle`, `rulesLink`…). Pure; no yearly data lives in components.
- `lib/time.ts` — manual ISO parsing for all display dates (SSR-safe).
- `lib/sportTheme.ts`, `lib/flags.ts` — pure lookups (theme per sport name,
  flag emoji → ISO code).
- `types/index.ts` — domain shapes shared by browser code. `sync-shared.mjs` also
  copies it to `functions/src/_shared/domain.ts`, which `functions/src/recompute.ts`
  and `functions/src/index.ts` import: one definition, no hand-kept duplicate.
- `app/admin/_components/` — `Modal` (role=dialog, focus trap, Esc, scroll lock) and
  `FeedbackProvider` (`useConfirm()`, `useNotify()`); the console never uses the
  browser's `confirm()` / `alert()`. `lib/useEscapeKey.ts` closes the mobile menus.
- `components/public/Empty.tsx` — shared empty state for public pages.
- `lib/structure.test.ts`, `lib/repoStandards.test.ts`, `lib/firestoreRules.test.ts`,
  `lib/edition-agnostic.test.ts`, `lib/design.test.ts` — guard tests (no
  `confirm`/`alert`, no `<style>` blocks, no organiser emails on public pages,
  standard repo files, Node version, CI workflow, shape of the security rules,
  template hygiene, ESN design rules, no real edition data in code).

## Decisions worth knowing

- **Static export, not SSR.** Hosting is cheap and results still feel live
  because all reads are client-side Firestore subscriptions.
- **Data, not code, per edition.** City, dates, venues, organisers, partners,
  rules PDF, points table — all live in `editions/{id}`; components fall back
  to sensible defaults when fields are absent. The demo seed (`/admin/seed`)
  is fictional and scoped to edition id `demo` (prefixed section/match ids);
  seeding also sets `settings/current` to `demo` and uses the fixed `sp-*`
  sport ids, refusing if another edition owns one of those sports.
- **Engine duplication is deliberate.** `lib/scoring` (and `types/index.ts`) must build
  without the functions toolchain and vice versa; the sync script copies them into
  `functions/src/_shared/` (generated, git-ignored). Tests run against the client copy.
- **One admin role via custom claim.** Public reads; writes and audit-log reads
  require `request.auth.token.admin == true` in `firestore.rules`. The claim is
  granted with `scripts/grant-admin.mjs` (Application Default Credentials for
  real projects, emulator REST with `--emulator`).
- **Template configuration.** `lib/siteConfig.ts` holds site name, organiser,
  fallbacks and the sport page ids; `.firebaserc` defaults to the placeholder
  project `demo-neg`. Branding assets are ESN-owned and the MIT licence does not
  cover them (see README).
- **Placeholder sentinels.** The seed and knockout flow write `'TBD'`; `'BYE'`
  and `slot-*` may appear in imported or hand-edited matches (applying a draw
  replaces `slot-*` keys). The engine's `isRealTeam()` treats all three as "not
  a team", while individual views check the specific sentinel their layout
  cares about.
