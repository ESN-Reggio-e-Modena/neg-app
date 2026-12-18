<img src="docs/assets/esn-logo.svg" alt="ESN" width="120">

# National Erasmus Games — Tournament App Template

A public template for running a **multi-sport tournament** with a live public
website and a password-protected admin console. It is built for the National
Erasmus Games (NEG) and keeps the ESN design system and branding, while every
yearly detail — city, dates, teams, venues, partners, schedule, results — is
**data in Firestore**, edited from the admin UI.

- **Public site** (`/`) — home hero and countdown, live matches, schedule,
  per-sport pages (standings, bracket, rules), overall leaderboard, organisers.
- **Admin console** (`/admin`) — edition, sports, sections (teams), group draw,
  matches and scores, standings recompute, audit log, demo seed.
- **Review-friendly structure** — pure scoring engine in `lib/scoring/` shared
  with one Cloud Function, Firestore access isolated in `lib/firestore/`,
  guard tests, accessible UI checks and CI on every change.

Italiano? Leggi [README.it.md](README.it.md).

> For bots and AI agents: read [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) first.

---

## Use this template

1. On GitHub, click **Use this template → Create a new repository** (or
   `gh repo create my-tournament --template ESN-Reggio-e-Modena/neg-app`).
2. Clone your new repository and install:
   ```bash
   git clone <your-repo-url>
   cd <your-repo>
   npm install
   npm ci --prefix functions   # Cloud Functions dependencies (needed to deploy Functions)
   ```
3. **Try it locally with fake data** (no Firebase project needed):
   ```bash
   npm run emulators        # terminal 1: local Auth + Firestore emulators
   npm run dev:emulators    # terminal 2: site on http://localhost:3000
   ```
   - Open the emulator UI at <http://127.0.0.1:4000> → Authentication → Add user
     (e.g. `demo@example.org` with a password).
   - Grant that emulator user the admin claim:
     `npm run admin:grant -- demo@example.org --emulator`
   - Sign in at `/admin/login`, open `/admin/seed` and click **Seed demo data**.
     This creates the fictional `demo` edition (NEG 2027, Exampleville) so every
     page has data.
   - Emulators need Java 21+ and the Firebase CLI (`npm i -g firebase-tools`).
4. **Connect your Firebase project**:
   ```bash
   cp .env.example .env.local   # paste your Firebase web app values
   firebase login
   firebase use --add           # add your project id (or pass --project to commands)
   ```
   Create a Firebase project with Firestore, Authentication (Email/Password),
   Hosting and Cloud Functions enabled. Cloud Functions v2 (`nodejs22`) requires
   the **Blaze** billing plan. Enable the web app, then paste its SDK config
   into `.env.local` and its project id into `.firebaserc`
   (`"default": "your-project-id"`).
5. **Publish rules, functions and site**:
   ```bash
   npm run build
   firebase deploy --only firestore:rules,functions,hosting
   ```
6. **Create the first admin**:
   - Add a user in Firebase console → Authentication → Users.
   - Authenticate for admin operations (Application Default Credentials):
     `gcloud auth application-default login` (or set
     `GOOGLE_APPLICATION_CREDENTIALS` to a service-account file kept outside
     this repository).
   - Grant the `admin` custom claim:
     ```bash
     npm run admin:grant -- organiser@example.org --project <your-project-id>
     ```
   - Sign in at `/admin/login`. The user must sign out and back in after the
     claim is granted because the claim lives in the ID token.
   - **Upgrading an existing project?** Grant the claim to every existing
     organiser (and have them sign out and back in) **before** deploying the
     new `firestore.rules`; otherwise their console writes stop until granted.
7. **Make it yours** — see [What to customise](#what-to-customise).

> `/admin/seed` writes demo-scoped documents under edition id `demo` (sections
> and matches use `demo-*` ids), but it also sets `settings/current` to `demo`
> and uses the fixed sport ids (`sp-futsal`, `sp-volleyball`, `sp-basket`,
> `sp-beach`); it refuses to run if another edition owns one of those sports.
> Never run it against a production project that has real editions.

---

## What to customise

| To change… | Where |
|---|---|
| Site name, short name, wordmark suffix (`ITALY`), organiser, fallback year/country, sport page ids | `lib/siteConfig.ts` — the single customisation point (tested by `npm test`) |
| Year, city, dates, opening ceremony, tagline, venues, organisers, partners, rules link | Admin → **Edition**; stored in `editions/{id}` |
| Which edition the public sees | Admin → Edition → **Set as current** (`settings/current`) |
| Sports, groups, advancing teams, win/draw points | Admin → **Sports** |
| Final-placement points (9, 6, 4, 3, 2, 1) | Admin → Sports → points table; defaults in `DEFAULT_POINTS_TABLE` (`lib/scoring/types.ts`) |
| Teams / sections | Admin → **Sections** |
| Group draw | Admin → **Draw** |
| Matches, venues, times, scores | Admin → **Matches**; standings recompute automatically |
| Scoring rules (points, tie-breaks, brackets, placements) | `lib/scoring/`, documented in `RULES.md` |
| Fixed UI copy | `components/public/*.tsx`, `components/Navbar.tsx`, `components/Footer.tsx`, `app/(public)/**/page.tsx`; browser title in `app/layout.tsx` |
| Colours, fonts, logo | ESN tokens in `app/esn-tokens.css`, shared styles in `app/globals.css`, fonts in `public/fonts/`, ESN logo in `public/logo/` and `components/EsnLogo.tsx`; app logo/icon `public/logo.png` and `public/Favicon.png` |
| Partners and logos | Admin → Edition → Partners (`logoUrl`); put images you serve yourself in `public/partners/` |
| Rules PDF | Put the PDF in `public/rules/` (then rebuild/redeploy) and set its path in the edition |
| Sport pages | `app/(public)/sports/[sportId]/`; ids allowed in `SITE.sportPageIds` (`lib/siteConfig.ts`) — rebuild after changing them |
| Firebase project | `.firebaserc` and `.env.local` |
| Security rules | `firestore.rules` (requires the `admin` custom claim for writes) |
| Server-side standings safety net | `functions/src/recompute.ts` and `functions/src/index.ts` |
| License and branding notice | `LICENSE` and the brand notes below |

Anything set in the admin console updates live without redeploying. Code
changes need a new build and deploy.

---

## Local development

### Emulators (no real data touched)

```bash
npm run emulators      # terminal 1 — Auth + Firestore emulators, UI at :4000
npm run dev:emulators  # terminal 2 — site at http://localhost:3000 with fake config
```

`dev:emulators` sets fake Firebase values inline and does not require
`.env.local` (those inline values take precedence over anything in it). The
published site and `npm run build` never use the emulators; only `dev:emulators`
does.

Optional end-to-end check with the emulators and `dev:emulators` running:

```bash
npm install --no-save playwright@1.66.0 axe-core@4.14.1
node scripts/smoke-emulators.mjs
```

It creates a fake admin user (with the claim), logs in, seeds the demo data,
recomputes standings and checks 16 routes (public + admin) plus the sport
Bracket tab at 360/768/1280 px for axe violations, clipped content and console
errors. It refuses to write unless the browser is really using the local
emulators.

### Real Firebase project

`npm run dev` reads `.env.local`; it reads and writes the real project. Use the
emulators or a test project if you only want to experiment.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on <http://localhost:3000> (needs `.env.local`) |
| `npm run emulators` | Local Firebase Auth + Firestore emulators |
| `npm run dev:emulators` | Dev server wired to the local emulators with fake values |
| `npm run build` | Static export to `out/` (needs `.env.local` or the fake values in `AGENTS.md`) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:watch` | Unit tests in watch mode |
| `npm run lint` | ESLint, including React Compiler rules |
| `npm run typecheck` | TypeScript check |
| `npm run test:rules` | Firestore rules tests on the emulator (needs Java 21 + Firebase CLI) |
| `npm run admin:grant -- <email> [--project <id>] [--revoke] [--emulator]` | Grant or revoke the `admin` custom claim (ADC for real projects, local REST for `--emulator`) |
| `node scripts/a11y-check.mjs` | Accessibility (axe) + layout check of the built public pages and `/admin/login` at 360/768/1280 px; needs `playwright` and `axe-core` installed with `--no-save` |
| `node scripts/smoke-emulators.mjs` | Emulator end-to-end smoke test (see above); not part of CI |
| `node functions/scripts/sync-shared.mjs` | Copy `lib/scoring/` + `types/index.ts` into `functions/src/_shared/`; `--help` explains usage |
| `cd functions && npm run build` | Sync shared engine + typecheck Cloud Functions |
| `cd functions && npm test` | Cloud Function tests (Vitest) |
| `cd functions && npm run serve` | Run Functions in the emulator (Firebase CLI) |
| `cd functions && npm run logs` | Read deployed Function logs (needs `firebase login`) |
| `cd functions && npm run deploy` | **Deploy** the Functions |

Every script under `functions/scripts/` and `scripts/grant-admin.mjs` answers
`--help` without side effects.

---

## Review map

| Area | Where | Notes |
|---|---|---|
| Public routes | `app/(public)/`, `components/public/` | Static export (`output: 'export'`), data read in the browser from Firestore |
| Admin console | `app/admin/` | `page.tsx` per route with `_hooks/` and `<route>.helpers.ts` on larger routes (login, audit and seed keep logic beside `page.tsx`); auth gate in `app/admin/layout.tsx` |
| Shared UI building blocks | `app/admin/_components/` (`Modal`, `FeedbackProvider`), `components/public/Empty.tsx`, `lib/useEscapeKey.ts` | No `confirm()`/`alert()`, dialogs use `Modal`, no `<style>` blocks in components |
| Scoring engine | `lib/scoring/` | Pure, no I/O or React, unit-tested; source of truth |
| Firestore access | `lib/firestore/` | One module per collection behind the barrel `index.ts` |
| Realtime hooks | `lib/hooks.ts` (`useEditionData`), `lib/edition.tsx`, `lib/auth.tsx` | Edition context is keyed on `settings/current` |
| Current edition & site config | `lib/edition.tsx`, `lib/siteConfig.ts` | Yearly content lives in the edition document, not components |
| Formatting & lookups | `lib/time.ts`, `lib/sportTheme.ts`, `lib/flags.ts` | Deterministic manual ISO parsing; pure lookups |
| Cloud Functions | `functions/src/index.ts`, `functions/src/recompute.ts` | Recompute standings + auto-assign knockout teams on match writes; `_shared/` is generated |
| Security rules | `firestore.rules`, `tests/rules/firestore.rules.test.ts` | Public reads; writes require the `admin` custom claim; audit log is append-only |
| Guard tests | `lib/structure.test.ts`, `lib/design.test.ts`, `lib/repoStandards.test.ts`, `lib/firestoreRules.test.ts`, `lib/edition-agnostic.test.ts` | Enforce accessibility labels, no inline `<style>`, template hygiene, ESN design tokens, no edition data in code |
| CI | `.github/workflows/ci.yml` | Lint, types, unit tests, site + Functions builds and tests, rules tests on emulator, a11y/layout check |
| Quality notes | `docs/QUALITY.md` | What is checked, how, and current known limits |

### Shared scoring engine

`lib/scoring/` (client) and `functions/src/_shared/` (server) must stay in
sync. After changing anything in `lib/scoring/` or `types/index.ts`:

```bash
node functions/scripts/sync-shared.mjs   # or: cd functions && npm run build
```

`functions/src/_shared/` is generated and git-ignored — never edit it directly.
The engine is the source of truth; see `RULES.md` before changing behaviour.

---

## Data model

Everything lives in Firestore. `settings/current` holds `{ editionId }` — the
edition the public site displays.

| Collection | Holds |
|---|---|
| `editions/{id}` | Year, city, dates, description, tagline, venues, organisers, partners, points table, rules link, cover image |
| `settings/current` | `{ editionId }` — active public edition |
| `sports/{id}` | Sport name, icon, active flag, groups, scoring config, stat type, advancing count |
| `sections/{id}` | Team / ESN section: name, country, flag, logo, sport ids, `noId` grouping multi-team entries |
| `matches/{id}` | Sport, two teams, stage, venue, datetime, status, scores, optional set scores |
| `standings/{editionId}` | Computed standings: overall + per sport |
| `draws/{editionId}` | Group-draw slot → section assignments |
| `auditLog/{id}` | Append-only admin action log (immutable in rules) |

Placeholder team ids in matches: `'TBD'` (knockout slot unknown), `'BYE'`, and
`slot-*` (pre-draw/imported datasets; applying a draw replaces matching keys).
The engine filters all three via `isRealTeam()`.

---

## Running a new edition (yearly playbook)

No code changes needed:

1. **Admin → Edition** — create a new edition (year, host city, dates, opening
   ceremony, cover image, rules PDF path). Mark it **current** to switch the
   whole public site.
2. **Admin → Sports** — add or enable the sports for this edition, their groups,
   scoring rules and final-placement points table.
3. **Admin → Sections** — add the participating ESN sections (teams).
4. **Admin → Draw** — assign sections to group slots, then apply the draw.
5. **Admin → Matches** — schedule fixtures (date, time, venue, stage).
6. **During the event** — enter scores in **Matches**; standings recompute
   client-side and via the Cloud Function safety net.

Code-side checks before opening a new edition:

- Add any new sport's id to `SITE.sportPageIds` in `lib/siteConfig.ts`, then
  rebuild and redeploy. A sport without a page id returns 404 on its public
  page; new sports created in the console get a random id.
- Update the browser title/wordmark via `lib/siteConfig.ts` (`name`,
  `shortName`, `wordmarkSuffix`, `fallbackYear`).
- Put the new rules PDF in `public/rules/` and set its path in the edition;
  remove or replace last year's PDF.
- Partner logos: set each partner's `logoUrl` in the edition and put the files
  in `public/partners/` if you serve them yourself.
- Empty edition fields are never invented: no city means no city text, no
  partners means only the organiser fallback, no rules URL means no rules link.

---

## Deployment (Firebase)

```bash
firebase login
firebase use --add                     # add/select your project id
npm run build
firebase deploy --only hosting
firebase deploy --only firestore:rules
firebase deploy --only functions
```

`firebase.json` is already wired: Hosting serves `./out`, Functions deploy from
`./functions` (Node 22), and the emulator suite is configured for local dev.
To change results or matches **no redeploy is needed** — only the admin console.
The app is a static export (`output: 'export'`); preview a build with a static
server such as `npx serve out`.

---

## Security

- **Public reads, claimed writes.** `firestore.rules` allows anyone to read the
  public collections and requires an `admin` custom claim for writes and audit
  log reads. Signing in alone is not enough.
- **Grant admins with the script.** `npm run admin:grant -- <email> --project <id>`
  uses Application Default Credentials (`gcloud auth application-default login`
  or `GOOGLE_APPLICATION_CREDENTIALS` pointing outside the repo). It prints the
  account uid and reminds the user to sign out and back in. Use `--revoke` to
  remove the claim. For local emulator users, add `--emulator`.
- **Never commit secrets.** The `NEXT_PUBLIC_FIREBASE_*` values are public
  client config by design; service-account keys (`*-firebase-adminsdk-*.json`,
  `serviceAccount*.json`) are not and are git-ignored. Never commit `.env.local`.
- **Disable public sign-up** in Firebase console → Authentication → Settings if
  only invited organisers should have accounts (only claimed admins can write).
- **Audit log is immutable.** Rules forbid updating or deleting `auditLog`
  entries; admin mutations call `logAdminAction(...)` after success.

Report vulnerabilities privately via the repository's **Security → Report a
vulnerability** form — see [SECURITY.md](SECURITY.md).

---

## Tests and quality

`npm test`, `npm run lint` and `npm run typecheck` must all pass before saving a
change; before deploying also run `npm run build`. GitHub Actions runs the same
checks plus `npm run test:rules` on the Firestore emulator, the Functions build
and tests, and the accessibility/layout check. See [docs/QUALITY.md](docs/QUALITY.md)
for the full list and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution rules.

---

## Design and branding

The UI follows the ESN design system for the measurable parts, enforced by
`lib/design.test.ts` and `lib/sportTheme.test.ts`:

- Colours come only from tokens in `app/esn-tokens.css` (no hex/rgb values
  elsewhere); `--neg-*` aliases in `app/globals.css` point to those tokens.
- Text never uses full brand cyan/magenta/green/orange on white; use
  `--accent-ink`, `--t-*-ink`, `--danger`, `--ok`, `--warn` for AA contrast.
- No gradients (except the ESN stripe), blurs or coloured shadows; no forced
  uppercase or letter-spacing; text at least 13 px; touch targets at least
  44 px; no decorative emoji; focus ring and reduced-motion support.
- Fonts: Lato and Kelson Sans in `public/fonts/`; DM Mono from Google Fonts for
  score numbers. Logo: `components/EsnLogo.tsx` with official files in
  `public/logo/` and `docs/assets/`.

**Licence note:** the MIT licence covers the code. The ESN name, ESN logos,
`public/logo/`, `docs/assets/`, Kelson Sans and the bundled sport illustrations
remain the property of their respective owners and are not relicensed by MIT;
Lato is under the SIL Open Font License (see [NOTICE.md](NOTICE.md)). Replace
these assets if you use this template outside ESN. The ESN logo files in this
template carry the section wording; swap in official assets for your own section
if needed and keep the proportions expected by `components/EsnLogo.tsx`.

---

## Known limits

- Sport pages exist only for the ids in `SITE.sportPageIds`; add the id and
  rebuild to publish a new sport page.
- The site is light-theme only. Many styles are inline (`style={{ … }}`); whole
  `<style>` blocks have been moved to `.css` files, but moving the rest is
  cleanup work, not required to run the template.
- The admin console beyond `/admin/login` needs a database and login, so CI
  cannot cover it; run `node scripts/smoke-emulators.mjs` locally or open
  `/admin/*` and check by hand after console changes.
- `npm run test:rules` needs Java 21 and the Firebase CLI. On macOS with
  Homebrew Java: `export JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home; export PATH="$JAVA_HOME/bin:$PATH"`.
- The demo seed (`/admin/seed`) is for local/emulator use only; it writes to
  edition id `demo`, sets `settings/current` to it and uses the fixed `sp-*`
  sport ids (refusing if another edition owns one of them).
- Dependencies may report development-only audit warnings from tooling such as
  `eslint-plugin-react-compiler`; do not run `npm audit fix --force`.

---

## Docs index

- [README.it.md](README.it.md) — guida in italiano
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, boundaries, data flow
- [docs/FEATURES.md](docs/FEATURES.md) — feature → code map
- [docs/QUALITY.md](docs/QUALITY.md) — checks, tests and quality notes
- [RULES.md](RULES.md) — tournament scoring rules
- [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) — conventions for AI coding agents
- [CONTRIBUTING.md](CONTRIBUTING.md) / [SECURITY.md](SECURITY.md) — contributing and reporting
- [NOTICE.md](NOTICE.md) — third-party brand assets, fonts and licenses

---

## License

Released under the [MIT License](./LICENSE). See the branding note above for
third-party brand assets and fonts.
