# Quality checks

What guards this template, how to run each check, and what is still manual.
Nothing here deploys or touches real Firebase data.

## Quick map

| Check | Command | Runs in CI |
|---|---|---|
| TypeScript types | `npm run typecheck` | Yes |
| ESLint (incl. React Compiler rules) | `npm run lint` | Yes |
| Unit tests (scoring engine, helpers, guard tests) | `npm test` | Yes |
| Cloud Function build + tests | `npm run build --prefix functions`, `npm test --prefix functions` (or inside `functions/`) | Yes |
| Static build (static export to `out/`) | `npm run build` with fake Firebase values (see AGENTS.md) | Yes |
| Firestore rules on the emulator | `npm run test:rules` (needs Java 21 + Firebase CLI) | Yes |
| Accessibility + layout of public pages and `/admin/login` | `node scripts/a11y-check.mjs` after a build, with `playwright` and `axe-core` installed via `npm install --no-save playwright@1.66.0 axe-core@4.14.1` | Yes |
| Emulator end-to-end smoke (login, seed, 16 routes + Bracket tab, axe, layout, console errors) | `node scripts/smoke-emulators.mjs` with `npm run emulators` and `npm run dev:emulators` running | No (local) |

The emulator smoke script creates its own fake admin user with the `admin`
custom claim, seeds the fictional `demo` edition and refuses to write unless the
browser is really talking to the local Firebase emulators (127.0.0.1:9099 and
127.0.0.1:8080). It covers the admin console pages that CI cannot reach because
they need an authenticated session and data.

## Guard tests (run by `npm test`)

- `lib/structure.test.ts` — no organiser emails on public pages, accessible
  form labels and icon roles, no browser `confirm()`/`alert()`, no `<style>`
  blocks in components, `<label htmlFor>` targets exist, error pages exist,
  caught console errors notify the user, scoring functions are defined once.
- `lib/design.test.ts` / `lib/sportTheme.test.ts` / `lib/brand.test.ts` — ESN
  design rules: tokens only, contrast-safe text colours, minimum text size,
  touch targets, no gradients/blur, sport colour contrast.
- `lib/firestoreRules.test.ts` — static invariants of `firestore.rules`:
  public reads, `isAdmin()` requires a signed-in user with the `admin` custom
  claim, audit log is immutable and admin-only.
- `lib/repoStandards.test.ts` — Node version pinning, CI workflow contents
  (no deploy, no secrets), standard repo files, no emails in community docs,
  `.firebaserc` uses the placeholder project `demo-neg`, docs referenced by
  other docs exist, template hygiene.
- `lib/edition-agnostic.test.ts` — no real edition values or old project ids
  hard-coded anywhere (including the demo seed).
- `tests/rules/firestore.rules.test.ts` — emulator suite (run by
  `npm run test:rules`, not `npm test`) checks success/failure for anonymous,
  signed-in-without-claim and admin-claimed users across every public collection
  plus audit-log read/create/immutability.
- `lib/grantAdmin.test.ts` — CLI argument validation for `scripts/grant-admin.mjs`
  (`--help`, missing flag values, emulator default); real/emulator grant paths
  are verified manually against the emulator.

## CI workflow

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests,
with read-only permissions and no secrets:

1. **Checks**: `npm ci`, lint, typecheck, `npm test`, static build with fake
   Firebase values, Functions install + build + tests.
2. **Rules**: Firestore emulator suite via `firebase-tools@15.17.0` and Vitest.
3. **Accessibility**: build with fake values, install Playwright Chromium and
   `axe-core`, run `node scripts/a11y-check.mjs` (9 pages × 360/768/1280 px).

## Manual / known limits

- The site is light-theme only; around 830 inline `style={{ … }}` remain in
  components (whole `<style>` blocks have been moved to `.css` files).
- Public sport pages are generated only for the ids in `SITE.sportPageIds`
  (`lib/siteConfig.ts`); add the id and rebuild for a new sport page.
- Pages/components have no component test framework; accessibility and layout
  are covered by the browser checks and guard tests. After a visual change,
  open the site and check it on phone and desktop sizes.
- The admin console beyond `/admin/login` is checked by the local emulator
  smoke script, not in CI; after console changes, run the smoke script or open
  `/admin/*` manually.
- `npm run test:rules` needs Java 21 and the Firebase CLI. On macOS with
  Homebrew Java: `export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"`.
- The demo seed (`/admin/seed`) is for local/emulator use only: it writes to
  edition id `demo`, sets `settings/current` to it and uses the fixed `sp-*`
  sport ids (refusing if another edition owns one of those sports).
- Dependencies may report development-only audit warnings from tooling; do not
  run `npm audit fix --force`.
