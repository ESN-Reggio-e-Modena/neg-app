# AGENTS.md

Guidance for AI coding agents working in this repository (a public ESN
tournament app template). Read this file top to bottom before making changes;
it tells you where things live and which rules keep the codebase coherent.

## What this is

Web app template for the **National Erasmus Games (NEG)** — a multi-sport
tournament for ESN sections. One codebase serves:

- **Public site** (`/`) — schedule, live scores, per-sport pages, overall standings.
- **Admin console** (`/admin`) — organisers manage editions, sports, sections,
  matches, the group draw and standings.

Everything that changes year-to-year (city, dates, teams, branding) is **data
in Firestore**, edited from the admin UI — never hard-coded. The demo seed is
fictional (`demo` edition) so the current codebase contains no real event dataset.

Stack: Next.js 16 (App Router, **static export**), React 19 + React Compiler,
TypeScript, Tailwind v4, Firebase (Firestore realtime reads in the browser,
Auth, one Cloud Function), Vitest.

## Repository layout

```
app/(public)/        Public routes (home, schedule, sports/[sportId], overall, organizers)
app/admin/           Admin routes, gated by app/admin/layout.tsx (auth redirect)
app/admin/seed/seed.ts  Fictional demo dataset seeder (edition id "demo")
components/public/   Shared public-site components (home sections, schedule cards, Flag, Empty)
lib/scoring/         PURE scoring engine — no I/O, unit-tested
lib/firestore/       All Firestore access; barrel index.ts, private _client.ts
lib/hooks.ts         useEditionData — edition-scoped Firestore subscription hook
lib/siteConfig.ts    Single customisation point (site name, organiser, fallbacks, sport page ids)
lib/useEscapeKey.ts  Esc closes menus and dialogs
app/admin/_components/  Modal (dialog) and FeedbackProvider (useConfirm / useNotify)
lib/time.ts          Deterministic date/time formatting (no new Date(iso) parsing)
types/index.ts       Shared domain types (Edition, Sport, Section, Match, Standings…)
functions/src/       Cloud Function: standings recompute + knockout assignment (index.ts, recompute.ts)
functions/test/      Vitest tests for the Cloud Function logic
firestore.rules      Security rules (public read, admin custom claim required for writes)
scripts/grant-admin.mjs  Grants/revokes the admin custom claim (--help explains usage)
.github/workflows/ci.yml  CI: lint, typecheck, test, build, Functions tests, rules tests, accessibility/layout check
docs/                ARCHITECTURE.md, FEATURES.md, QUALITY.md
README.it.md         Plain-Italian guide for organisers (keep setup changes in sync)
```

Route-local code lives beside its route: `page.tsx` plus `_components/` and
`_hooks/` subdirectories, with pure logic extracted into `<area>.helpers.ts`
(co-located `<area>.helpers.test.ts` when practical).

## Architectural rules (do not violate)

1. **`lib/scoring/` stays pure.** No Firestore, no React, no environment
   access. It runs identically in browser tests and inside Cloud Functions.
2. **Keep `lib/scoring/` and `functions/src/_shared/` in sync.** After any
   change under `lib/scoring/` or `types/index.ts`, run
   `node functions/scripts/sync-shared.mjs` (or just `cd functions && npm run build`).
   `_shared/` is a generated copy — never edit it directly.
3. **All Firestore access goes through `lib/firestore/`.** Components and
   hooks import from the `@/lib/firestore` barrel only. Realtime data flows
   through `useEditionData(editionId, subscribeX, initial)` in `lib/hooks.ts`.
4. **Date formatting uses `lib/time.ts`.** It parses ISO strings manually to
   avoid SSR/client timezone drift. Do not introduce `new Date(iso)` or
   `toLocaleDateString` for display formatting. (Only exception: relative
   "time ago" labels may use date-fns' `formatDistanceToNow`.)
5. **Yearly content belongs in the `editions/{id}` document**, with neutral
   fallbacks centralised in `lib/siteConfig.ts` — never a previous edition's
   city, sponsor or PDF hard-coded in a component or in the demo seed.
6. **React Compiler targets the code**: avoid `setState` directly in an effect
   body and `try/finally` in components. Prefer derived state or the
   during-render adjust pattern (see existing hooks for examples).
7. **Admin mutations log to the audit trail** via `logAdminAction(...)` from
   `lib/firestore` after the write succeeds (best-effort, never blocks).
8. **Placeholder team IDs** in matches: `'TBD'` (knockout slot not yet known),
   `'BYE'`, and `slot-*` (may appear in pre-draw/imported datasets; applying a
   draw replaces any team ID matching a draw-map key). The engine filters all
   three with `isRealTeam()`; UI checks the specific sentinel each view cares
   about.
9. **Console feedback and styling.** No `confirm()` / `alert()`: use `useConfirm()` and
   `useNotify()` from `app/admin/_components/FeedbackProvider`. Dialogs use `Modal`.
   No `<style>` blocks in components: put CSS in a `.css` file beside the component.
   `lib/structure.test.ts` enforces all three.
10. **Writes require the `admin` custom claim.** Never loosen `firestore.rules`
    to "any signed-in user"; grant the claim with `scripts/grant-admin.mjs`.
    The emulator smoke script and rules tests set `{ admin: true }` in test tokens.

## Where different changes belong

| Change | Touch |
|---|---|
| Scoring / standings / advancement rules | `lib/scoring/*` (+ tests, then sync to functions) |
| New Firestore collection or query | new module in `lib/firestore/`, export via its barrel |
| Public page / section | `app/(public)/...` route or `components/public/` |
| Admin page / form | `app/admin/<route>/` (page + `_hooks/` + `<route>.helpers.ts`) |
| Domain type change | `types/index.ts`; then `node functions/scripts/sync-shared.mjs` (copies it to `functions/src/_shared/domain.ts`) |
| Date display | `lib/time.ts` |
| Cloud Function behavior | `functions/src/index.ts` / `functions/src/recompute.ts` (+ tests in `functions/test/`) |
| Security rules | `firestore.rules` (+ static test `lib/firestoreRules.test.ts`, emulator tests in `tests/rules/firestore.rules.test.ts`) |
| Template-level identity / defaults | `lib/siteConfig.ts`; branding assets in `public/` and `components/EsnLogo.tsx` |

## Commands

```bash
npm ci                # install exactly what package-lock.json says (Node 22, see .nvmrc)
npm run lint          # ESLint (includes eslint-plugin-react-compiler rules)
npm test              # Vitest unit tests (scoring engine + helper modules + guard tests)
npm run typecheck     # tsc --noEmit
npm run test:rules    # firestore.rules on the emulator (needs Java 21 + Firebase CLI; also runs on GitHub)
npm run dev           # dev server (needs .env.local, see README)
npm run emulators     # local Firebase emulators + npm run dev:emulators in a second terminal to exercise /admin with fake data
npm run admin:grant -- <email> [--project <id>] [--revoke] [--emulator]  # grant/revoke admin custom claim
node functions/scripts/sync-shared.mjs   # after touching lib/scoring/ or types/
cd functions && npm run build            # sync + typecheck functions
cd functions && npm test                 # sync + run Function tests (Vitest)
```

There is no `start` script: the app is a static export. Preview a build with `npx serve out`.

Build (static export → `./out`). It needs Firebase values: the real ones in `.env.local`, or these fake
ones, which make the site open empty and never touch real data (this is what CI uses; exits 0):

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=fake-api-key NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost \
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-neg NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-neg.appspot.com \
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=000000000000 \
NEXT_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:0000000000000000 npm run build
```

Accessibility and layout of the public pages and `/admin/login` (axe + clipped content at 360/768/1280 px), after a build.
The tools are not in `package.json`; install them on demand (Google Chrome is used locally, Chromium in CI):

```bash
npm install --no-save playwright@1.66.0 axe-core@4.14.1
node scripts/a11y-check.mjs      # exits 1 on any serious/critical violation or overflow; --help explains
```

`lint`, `typecheck`, and `test` are all gates — all three must be green. The a11y check does not see
`/admin` beyond the login page (it needs data and an account): `lib/structure.test.ts` covers form labels there.
For the console and the sport pages with data, run the Firebase emulators (`npm run emulators`, then
`npm run dev:emulators` and `/admin/seed` in the browser — emulator only, see README). Create an emulator
user in the UI and run `npm run admin:grant -- <email> --emulator` before signing in (or let the smoke script
do it). With both running, `node scripts/smoke-emulators.mjs` creates a fake emulator user with the admin
claim, seeds, recomputes standings and checks 16 routes (all public pages + the admin console; login and seed
are part of its own flow, plus the sport Bracket tab) at 360/768/1280 px (axe, clipped content, console
errors, route content). It refuses to seed unless the browser is actually talking to the local emulators
(127.0.0.1:9099 and 127.0.0.1:8080).

## How to add a module

1. **Pick the place** from "Where different changes belong". Pure logic goes in a file with no React and no Firestore
   (`lib/scoring/` or `app/admin/<route>/<route>.helpers.ts`); Firestore access only in `lib/firestore/`.
2. **Create the file** next to what it serves. Example: a new Firestore collection gets its own
   `lib/firestore/<collection>.ts` (model: `lib/firestore/audit.ts`), then one line `export * from './<collection>';`
   in `lib/firestore/index.ts`. Components import from `@/lib/firestore`, never from the file.
3. **Add its type** to `types/index.ts` if the domain changes, then run `node functions/scripts/sync-shared.mjs`.
4. **Write the test first** (next section), then the code.
5. **Check**: `npm run lint && npm run typecheck && npm test`, and `npm run build` with the fake values above.
   Changes under `lib/scoring/` also need `cd functions && npm run build && npm test` and an update of `RULES.md` if behaviour changes.

## How to add a test

- **Where**: next to the code, `<name>.test.ts` (root Vitest runs `lib/**`, `app/**`, `components/**`). Examples:
  `lib/scoring/groups.test.ts`, `app/admin/draw/draw.helpers.test.ts`. Cloud Function tests live in
  `functions/test/*.test.ts` (run by `cd functions && npm test`). Rules about the shape of the codebase go
  in `lib/structure.test.ts`; design rules (colours, sizes) in `lib/design.test.ts`; template hygiene in
  `lib/repoStandards.test.ts`.
- **How**: write the failing test, run it alone (`npx vitest run path/to/file.test.ts`) and read why it fails, write
  the smallest code that passes, then run `npm test`. Use made-up names, never real people (see CLAUDE.md).
- **Not unit-testable here**: pages and components (no component tests). Cover them with a rule in
  `lib/structure.test.ts` or the a11y check, and say in the PR what was checked by hand.
- **If a structure/design test fails**, fix the file it names, not the test.

## Read before modifying

- Scoring behavior: `RULES.md` (domain rules) and `lib/scoring/` sources.
- Feature → code mapping: `docs/FEATURES.md`.
- Module boundaries and data flow: `docs/ARCHITECTURE.md`.
- Checks and known limits: `docs/QUALITY.md`.
- Setup, env vars, deployment, yearly playbook: `README.md` (and `README.it.md` for the Italian guide).
