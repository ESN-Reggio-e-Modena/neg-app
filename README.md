# National Erasmus Games — Tournament App

A web app for the **National Erasmus Games (NEG)** — a multi‑sport tournament
for Erasmus Student Network (ESN) sections. It serves two audiences from one
codebase:

- **Public site** — schedule, live scores, sport pages, overall standings and
  the organising team, for participants and spectators.
- **Admin console** — a password‑protected back office where organisers manage
  the edition, sports, sections (teams), matches, the group draw and standings.

Everything that changes from year to year (host city, dates, branding, rules,
teams, schedule…) is **data**, edited from the admin UI — not code. Running a
new edition is an admin task, not a redeploy.

🔗 **Live:** https://neg-app-test.web.app

---

## Tech stack

| Area        | Choice                                                            |
|-------------|-------------------------------------------------------------------|
| Framework   | [Next.js](https://nextjs.org) 16 (App Router, Turbopack)          |
| Language    | TypeScript, React 19 (React Compiler enabled)                     |
| Styling     | Tailwind CSS v4 + plain CSS variables                             |
| Data        | Firebase **Firestore** (real‑time)                                |
| Auth        | Firebase **Auth** (email/password)                                |
| Server      | Firebase **Cloud Functions** v2 (standings recompute)             |
| Hosting     | Firebase **Hosting** (static export)                              |
| Tests       | [Vitest](https://vitest.dev) — the scoring engine is unit‑tested  |

The site is built as a **static export** (`output: 'export'`) and served from
Firebase Hosting. All live data is read from Firestore in the browser, so the
static HTML never needs to be rebuilt when results change.

---

## Quick start

### Prerequisites

- **Node.js 20+** and npm
- A **Firebase project** (Firestore + Auth + Hosting). You can reuse the
  existing `neg-app-test` project or create your own.
- The [Firebase CLI](https://firebase.google.com/docs/cli): `npm i -g firebase-tools`

### 1. Install

```bash
git clone <this-repo-url>
cd neg-app
npm install
```

### 2. Configure environment

Copy the example file and fill in your Firebase **web app** config (Firebase
console → Project settings → *Your apps* → SDK setup):

```bash
cp .env.example .env.local
```

```dotenv
# .env.local — all values are public client config (safe to expose)
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

> These `NEXT_PUBLIC_*` values ship in the browser bundle by design — that is
> normal for Firebase. Access control lives in the Firestore security rules and
> Auth, **not** in hiding the API key.

### 3. Run

```bash
npm run dev        # http://localhost:3000  (public site)
                   # http://localhost:3000/admin/login  (admin)
```

### 4. Create the first admin

Any user who can sign in is treated as an organiser (see
[Security](#security)). Create an account in the Firebase console
(**Authentication → Users → Add user**), then log in at `/admin/login`.

---

## Useful commands

```bash
npm run dev        # Dev server with hot reload
npm test           # Unit tests (Vitest) — scoring engine + helper modules
npm run typecheck  # tsc --noEmit
npm run build      # Production build → static export in ./out (needs .env.local)
```

> The site is a **static export** (`output: 'export'`). To preview a build,
> serve the generated `./out` folder with any static server — `next start`
> does not apply to exported output.

---

## Project structure

```
app/
  (public)/          Public site (home, schedule, sports, overall, organizers)
  admin/             Back office (login, edition, sports, sections, matches,
                     draw, standings, seed) — gated by app/admin/layout.tsx
components/          Shared + public UI components (home sections, schedule cards)
lib/
  firebase.ts        Firebase SDK init (reads NEXT_PUBLIC_* env)
  auth.tsx           Auth context / useAuth()
  edition.tsx        Current-edition context / useCurrentEdition()
  hooks.ts           useEditionData — the one pattern for realtime subscriptions
  firestore/         All Firestore reads/writes; barrel index.ts + one module
                     per collection (_client.ts is private wiring)
  time.ts            Deterministic date/time formatting helpers
  hooks.ts           useEditionData() realtime-subscription hook
  scoring/           Pure, unit-tested scoring engine (points, standings,
                     group advancement, placements, tie-breaks…)
functions/
  src/index.ts       Cloud Function: recompute standings on any match write
  src/_shared/       COPY of lib/scoring, used server-side (see note below)
firestore.rules      Security rules
firebase.json        Hosting / Functions / Firestore / emulators config
types/index.ts       Shared TypeScript types (Edition, Sport, Section, Match…)
docs/                ARCHITECTURE.md and FEATURES.md (feature → code map)
AGENTS.md            Conventions for AI coding agents
```

### The scoring engine is shared, and it's the source of truth

`lib/scoring/` (client) and `functions/src/_shared/` (server) must stay in sync
— the Cloud Function recomputes standings as a safety net using the same logic.
After changing anything under `lib/scoring/`, mirror it:

```bash
node functions/scripts/sync-shared.mjs
```

The engine is covered by Vitest tests — **run `npm test` before committing
scoring changes.**

---

## Data model

All collections live in Firestore. The "which edition is live" pointer is the
singleton `settings/current`.

| Collection         | Holds                                                         |
|--------------------|---------------------------------------------------------------|
| `editions/{id}`    | Year, city, dates, branding, rules link, venues, organisers…  |
| `settings/current` | `{ editionId }` — the edition the public site displays         |
| `sports/{id}`      | A sport: scoring rules, groups, advancement, points table     |
| `sections/{id}`    | A team / ESN section (name, country, flag)                    |
| `matches/{id}`     | A fixture: sport, two sections, datetime, venue, stage, score |
| `standings/{editionId}` | Computed standings (overall + per sport)                 |
| `draws/{editionId}`| Group-draw slot → section assignments                          |
| `auditLog/{id}`    | Append-only admin action log — the admin UI appends an entry after every successful mutation |

The **2026 edition** is populated with the real tournament results (29 ESN
sections; full group-stage and knockout matches across all four sports). Group
standings, brackets, placements and the overall leaderboard are all computed by
the scoring engine from those match documents.

---

## Running a new edition (yearly playbook)

No code changes needed:

1. **Admin → Edition** — create a new edition (year, host city, dates, opening
   ceremony, cover image, rules PDF link). Mark it **current** to flip the whole
   public site over.
2. **Admin → Sports** — add/enable the sports for this edition and their scoring
   rules and final-placement points table.
3. **Admin → Sections** — add the participating ESN sections (teams).
4. **Admin → Draw** — assign sections to group slots, then *apply* the draw to
   generate/seed matches.
5. **Admin → Matches** — schedule fixtures (date, time, venue, stage).
6. **During the event** — enter scores in **Matches**; standings recompute
   automatically (client-side and via the Cloud Function safety net).

The rules PDF is read from `/public/rules/` — drop the new year's PDF there and
point the edition's *rules URL* at it (e.g. `/rules/NEG 2027 Rulebook.pdf`).

---

## Deployment (Firebase)

```bash
firebase login
firebase use <your-project-id>          # e.g. neg-app-test

# Hosting (static site)
npm run build && firebase deploy --only hosting

# Security rules
firebase deploy --only firestore:rules

# Cloud Functions (standings recompute)
firebase deploy --only functions
```

`firebase.json` is already configured: Hosting serves `./out`, Functions deploy
from `./functions` (Node 20), and the emulator suite is wired for local dev
(`firebase emulators:start`).

---

## Security

The Firestore rules give **public read** access (the site is public) and allow
**writes to any signed-in user**. This is a deliberate single-organisation
model: there is one admin role, and every authenticated organiser may edit the
shared dataset.

⚠️ **Before opening sign-up to the public**, harden this — see the commented
guidance at the top of [`firestore.rules`](./firestore.rules): gate writes on a
custom `admin` claim and/or disable public email/password sign-up in the
Firebase console. Until then, only hand out credentials to trusted organisers.

---

## Contributing / maintenance notes

- **Branch off `main`**, open a PR. Keep changes scoped.
- **Run `npm test` and `npm run build`** before pushing; both must be green.
- The codebase targets the **React Compiler** — avoid `setState` directly in an
  effect body and `try/finally` in components (the compiler can't optimise them;
  prefer derived state, the during-render adjust pattern, or cleanup-time resets).
- Keep `lib/scoring/` and `functions/src/_shared/` in sync (see above).
- Yearly/variable content belongs in the `edition` document, not in code, with a
  sensible fallback for when a field is unset.

---

## License

Released under the [MIT License](./LICENSE).
