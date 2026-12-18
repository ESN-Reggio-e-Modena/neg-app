@AGENTS.md

# Working with non-developers

This is a public template for a tournament website and admin console (Next.js +
Firebase, no LLM). Many people who use it are organisers, not developers, and
may write in Italian. Reply in the user's language in plain words, explain
acronyms the first time, and say **what changed**, **which files**, and **how to
check it** (for example "run `npm run dev` and open the footer"). Run the checks
before claiming something is done and report the real output. `AGENTS.md` has
the architecture rules: follow them.

## Map of the files

- `app/(public)/`, `components/public/`, `components/Navbar.tsx`,
  `components/Footer.tsx`: public site (UI copy in English).
- `app/admin/`: console. Each route has `page.tsx`; larger routes add `_hooks/`
  and `<page>.helpers.ts`, while small routes (login, audit, seed) keep logic
  beside `page.tsx`. `app/admin/seed/` is a fictional demo dataset (`demo`).
- `lib/scoring/`: pure scoring engine, source of truth; `functions/src/_shared/`
  is a generated copy plus `types/index.ts` → `_shared/domain.ts` (do not edit).
- `lib/siteConfig.ts`: single customisation point (site name, organiser,
  fallback year/country, sport page ids). No edition values (city, partners,
  rules) in components: those live in the edition document in Firestore.
- `app/admin/_components/`: shared console pieces: `Modal` and
  `FeedbackProvider` (`useConfirm()` / `useNotify()`). `lib/useEscapeKey.ts`
  closes menus with Esc. `components/public/Empty.tsx` is the shared public
  empty state.
- `.github/workflows/ci.yml`: checks run by GitHub. `SECURITY.md` and
  `CONTRIBUTING.md`: reporting and contribution rules.
- `lib/firestore/`: all data access. `lib/time.ts` formats dates.
  `lib/sportTheme.ts` holds sport colours.
- `functions/`: Cloud Function (standings recompute + knockout assignment) in
  `src/recompute.ts` and `src/index.ts`, tests in `functions/test/`, plus
  `functions/scripts/sync-shared.mjs` (answers `--help`).
- `firestore.rules`: security rules (public read, writes require the `admin`
  custom claim). `scripts/grant-admin.mjs` grants/revokes the claim.
  `firebase.json` and `.firebaserc`: project and deployment (`demo-neg` is the
  template placeholder).
- `app/esn-tokens.css`: ESN design tokens (the only file with hand-written
  colours). `app/globals.css`: `--neg-*` aliases, fonts, buttons, forms,
  `.esn-bar` stripe. `public/logo/` and `components/EsnLogo.tsx`: ESN logo.
- `RULES.md` (scoring rules), `docs/ARCHITECTURE.md`, `docs/FEATURES.md` and
  `docs/QUALITY.md`: read before changing things. `README.it.md` is the
  Italian guide for organisers.

## Commands

- `npm install`, `npm run dev` (local, <http://localhost:3000>, needs
  `.env.local`).
- `npm test` (Vitest), `npm run lint`, `npm run typecheck`: **all three must
  pass** after every change.
- `npm run test:rules`: tests `firestore.rules` on the emulator (needs Java and
  the Firebase CLI; also runs on GitHub). Not part of `npm test`.
- Local data without touching real Firebase: `npm run emulators` (one terminal)
  and `npm run dev:emulators` (another); steps in README. Never put
  `NEXT_PUBLIC_USE_EMULATORS` in `.env.local`.
- `npm run admin:grant -- <email> [--project <id>] [--revoke] [--emulator]`:
  grants/revokes the `admin` custom claim used by the rules.
- `npm run build` (site in `out/`): without a real project use the fake values
  in README.
- `node functions/scripts/sync-shared.mjs` after any change in `lib/scoring/`;
  `cd functions && npm run build` typechecks Functions; `cd functions && npm test`
  runs Function tests.

## Rules

- **No secrets in git**: `.env.local`, service-account keys
  (`…-firebase-adminsdk-….json`), organiser passwords.
- **No personal data** of players, teams or organisers (people's names, emails,
  phones) in tests, code or commits: use made-up names; the demo seed is
  fictional.
- **Do not loosen `firestore.rules`** (for example open writes to everyone or
  make the audit log mutable). Writes require `request.auth.token.admin == true`.
- **The scoring engine is the source of truth** (`RULES.md`, `lib/scoring/`):
  every change needs tests, then `node functions/scripts/sync-shared.mjs`, and
  `RULES.md` if behaviour changes. Never touch `functions/src/_shared/`.
- **ESN design**: colours are tokens only (`app/esn-tokens.css`, never
  hex/rgb elsewhere) and text never uses full brand colours — use `--accent-ink`,
  `--t-*-ink`, `--danger`, `--ok`, `--warn` for AA contrast. No gradients,
  blurs, coloured shadows, forced uppercase or letter-spacing; text at least
  13 px; touch targets at least 44 px (`.btn-*`, `.icon-btn`, links); no
  decorative emoji. `lib/design.test.ts` and `lib/sportTheme.test.ts` enforce
  these: if they fail, fix the file they name, not the test. Fonts Lato and
  Kelson Sans; ESN logo (`components/EsnLogo.tsx`; files in `public/logo/` and
  `docs/assets/` are official copies). The site is light-theme only: do not
  redesign it without an explicit request.
- **Console**: no `confirm()` or `alert()` (use `useConfirm()` and `useNotify()`),
  dialogs use `Modal`, and no `<style>` blocks in components (put CSS in a
  sibling `.css` file). `lib/structure.test.ts` enforces these: fix the code,
  not the test.
- Sport page ids are listed in `SITE.sportPageIds` (`lib/siteConfig.ts`): a new
  sport has no public page until its id is added and the site rebuilt.
- `/admin/seed` replaces data under edition id `demo` with demo data, sets
  `settings/current` to `demo` and uses fixed `sp-*` sport ids (refusing if
  another edition owns them): never run it or suggest it on a real production
  project.
- No LLM in this project: do not add one.
- Keep docs in English (with the Italian `README.it.md` kept in sync when
  user-facing setup changes). UI copy, code comments and new commits in
  English; existing tooling scripts, CI labels and test comments may remain
  Italian. Use clear commit messages.

## How to explain changes

Say **what changed** (one or two sentences), **in which files**, and **how to
verify it** (for example "run `npm test`" or "start `npm run dev` and check the
footer"). Before saying "done", run the checks and paste the real last lines of
the output.

## When to ask for confirmation

Ask before:
- `git push`, rewriting git history, deleting files;
- any `firebase deploy` (hosting, rules or Functions): it publishes the real
  site;
- anything that writes to Firestore or Authentication of a real project
  (console saves, `/admin/seed`, credential scripts);
- changing `firestore.rules`, `functions/`, `firebase.json`, `.firebaserc`, ESN
  colours or logos.
