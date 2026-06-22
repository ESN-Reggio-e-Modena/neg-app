# NEG Finalize Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish IEG→NEG: fix layout (impeccable), remove ALL IEG references, make the app fully admin-UI-configurable per year, clean dead code, deploy to Firebase Hosting (static export), and test every admin op + user flow via Chrome DevTools MCP.

**Architecture:** The app is ~entirely client-rendered Firestore subscriptions. Yearly-variable content moves into the Firestore `Edition` doc (admin-editable), so no code edits per year. Deploy is a Next static export (`output:'export'`) to free Firebase Hosting. Mechanical rebrand/cleanup tasks gate on `build`+grep; data-model tasks gate on `tsc`+`build`+`test`.

**Tech Stack:** Next.js 16 (App Router, static export), React 19, TypeScript, Firebase (Firestore/Auth/Hosting), Tailwind v4, vitest, impeccable, chrome-devtools-mcp.

## Global Constraints
- App runs against `.env.local` → `neg-app-test` (Firestore public-read/authed-write rules deployed). Web apiKey is non-secret.
- Engine stays pure (`lib/scoring/` imports only siblings + `./_match-types`). No new runtime deps except dev tools (impeccable, chrome-devtools-mcp).
- English-only copy. NO "International Erasmus Games", "IEG", "Porto", "Douro" strings anywhere in shipped code/copy.
- Each task ends green: `npx tsc --noEmit && npm test && npm run build` (32 tests today). Commit per task.
- Functions deploy needs Blaze — OUT OF SCOPE, flag only.
- Don't rename the repo folder. Don't restructure the engine.

---

### Task 1: Dead-code & dead-asset cleanup

**Files:**
- Modify: `package.json` (drop deps)
- Delete: `games_schedule.json`, `IEG Rulebook 2025-12-14.pdf`, `public/rules/IEG 2026 3x3 Basketball Tournament Rules.pdf`, `public/rules/IEG 2026 Futsal Tournament Rules.pdf`, `public/rules/IEG 2026 Sports RULEBOOK.pdf`, `public/rules/IEG 2026 Volleyball Tournament Rules.pdf`

Context: `@supabase/supabase-js` and `react-countdown` have zero importers (verified by grep). `games_schedule.json` is unreferenced. The 4 `IEG*.pdf` are superseded by `public/rules/NEG 2026 Rulebook.pdf` (verify no component links the old paths before deleting).

- [ ] **Step 1:** Grep to confirm zero references, then delete:
```bash
cd /Users/mariocodarin/Documents/IEG_APP
grep -rn "react-countdown\|@supabase\|games_schedule\|IEG 2026.*Rules\|IEG Rulebook 2025" --include="*.ts" --include="*.tsx" app components lib | grep -v node_modules   # expect: no rules-PDF link refs
git rm "games_schedule.json" "IEG Rulebook 2025-12-14.pdf" "public/rules/IEG 2026 3x3 Basketball Tournament Rules.pdf" "public/rules/IEG 2026 Futsal Tournament Rules.pdf" "public/rules/IEG 2026 Sports RULEBOOK.pdf" "public/rules/IEG 2026 Volleyball Tournament Rules.pdf"
```
- [ ] **Step 2:** Remove `"@supabase/supabase-js": "^2.103.3",` and `"react-countdown": "^2.3.6",` lines from `package.json` dependencies. Run `npm install` to update the lockfile.
- [ ] **Step 3:** Verify: `npx tsc --noEmit && npm test && npm run build` → clean / 32 pass / build succeeds.
- [ ] **Step 4: Commit** — `chore: remove dead deps (supabase, react-countdown) and superseded IEG PDFs/json`

---

### Task 2: Rename CSS tokens `--ieg-*` → `--neg-*`

**Files:** Modify all `.css`/`.tsx`/`.ts` files containing `--ieg-` (526 occurrences; `app/globals.css` defines them, components consume via `var(--ieg-*)`).

Context: These are CSS custom properties (`--ieg-bg`, `--ieg-accent`, etc.). Renaming is a pure global string replace — definitions and all `var()` consumers must change together. No semantic change.

- [ ] **Step 1:** Global replace across source (NOT node_modules/.next):
```bash
cd /Users/mariocodarin/Documents/IEG_APP
grep -rl -- "--ieg-" app components lib --include="*.css" --include="*.tsx" --include="*.ts" | while read f; do
  LC_ALL=C sed -i '' 's/--ieg-/--neg-/g' "$f"
done
grep -rn -- "--ieg-" app components lib 2>/dev/null | grep -v node_modules   # expect: ZERO
```
- [ ] **Step 2:** Verify: `npx tsc --noEmit && npm test && npm run build` → clean / 32 pass / build succeeds (CSS vars resolve; no visual change).
- [ ] **Step 3:** Commit — `refactor(css): rename --ieg-* design tokens to --neg-*`

---

### Task 3: Strip remaining IEG/Porto copy + delete iegPoints shim + package name

**Files:**
- Delete: `lib/iegPoints.ts`
- Modify: `app/admin/sports/page.tsx`, `components/public/SportCards.tsx`, `lib/firestore.ts` (repoint iegPoints imports), `package.json` (name), plus any component/admin/doc files with leftover "International"/"Porto"/"Douro"/"IEG" copy strings.

Context: `lib/iegPoints.ts` is a zero-logic re-export shim of `@/lib/scoring`. Its 3 importers (`app/admin/sports/page.tsx`, `components/public/SportCards.tsx`, `lib/firestore.ts`) should import the same names directly from `@/lib/scoring`. `package.json` name is `ieg-scaffold`.

- [ ] **Step 1:** Repoint imports: in the 3 importer files, change `from '@/lib/iegPoints'` → `from '@/lib/scoring'` (the shim re-exports the same symbols, so names are unchanged). Then `git rm lib/iegPoints.ts`.
- [ ] **Step 2:** Change `package.json` `"name": "ieg-scaffold"` → `"name": "neg-app"`.
- [ ] **Step 3:** Find & fix user-facing IEG/Porto/Douro copy strings (NOT the `--neg-` tokens, NOT the `neg-app-test`/spec/plan paths):
```bash
cd /Users/mariocodarin/Documents/IEG_APP
grep -rniE "international erasmus|\bIEG\b|porto|douro" app components --include="*.tsx" --include="*.ts" | grep -v node_modules
```
For each hit that is user-visible copy or an alt/comment, replace with the NEG/Cesenatico equivalent (e.g. "National Erasmus Games", "Cesenatico"). README/PLAN/RULES.md: update the IEG references in prose to NEG.
- [ ] **Step 4:** Verify zero shipped IEG copy: re-run the grep from Step 3 over `app components` → only acceptable residue (none expected). Then `npx tsc --noEmit && npm test && npm run build` → clean / 32 pass / build succeeds.
- [ ] **Step 5:** Commit — `refactor: remove iegPoints shim, rebrand residual IEG/Porto copy to NEG`

---

### Task 4: Edition model — add venues/organizers/partners (admin-editable)

**Files:**
- Modify: `types/index.ts` (extend `Edition`)
- Modify: `lib/seed.ts` (seed the new fields with the current NEG demo values)

**Interfaces:**
- Produces: `Edition.venues?: { name: string; address: string; mapUrl?: string }[]`, `Edition.organizers?: { name: string; role: string; photoUrl?: string; email?: string }[]`, `Edition.partners?: { name: string; logoUrl?: string; url?: string }[]`, `Edition.tagline?: string`. All optional → components fall back to current hardcoded defaults when absent (no break).

Context: `Edition` (in `types/index.ts`) already has year/city/country/dates/description/coverImageUrl/openingCeremonyDate/pointsTable. Venues/organizers/partners are currently hardcoded in components (Task 6 wires them). Keep them optional so the read side degrades gracefully.

- [ ] **Step 1:** Add the four optional fields above to the `Edition` interface in `types/index.ts`, with the `// ` comments describing each.
- [ ] **Step 2:** In `lib/seed.ts`, populate `venues`, `organizers`, `partners`, `tagline` on the seeded edition with the current NEG demo values (Cesenatico venues: Centro Sportivo Ponente Ghezzi, Pala Cesenatico, EuroCamp Cesenatico; organizers/partners can be the existing placeholder set). Keep it a small representative sample — this is bootstrap data.
- [ ] **Step 3:** Verify: `npx tsc --noEmit && npm test && npm run build` → clean / 32 pass / build succeeds.
- [ ] **Step 4:** Commit — `feat(model): Edition venues/organizers/partners/tagline (optional, admin-editable)`

---

### Task 5: Admin edition editor — edit venues/organizers/partners

**Files:** Modify `app/admin/edition/page.tsx` (304 lines; already edits year/city/dates/description/pointsTable).

Context: The edition admin page already loads the current edition into a form and writes it back via the firestore update helper. Add minimal editors for the three new array fields. **Ponytail:** use one `<textarea>` per array holding pretty-printed JSON (parse on save, validate it's an array, show an inline error on parse failure) rather than bespoke per-row CRUD — fully admin-editable, minimal UI. Add a plain text input for `tagline`.

- [ ] **Step 1:** Read the file fully. Add to the form state: `venuesJson`, `organizersJson`, `partnersJson` (strings) and `tagline` (string). On load, set them from `JSON.stringify(edition.venues ?? [], null, 2)` etc.
- [ ] **Step 2:** Add to the modal/form: a labeled `<textarea>` for each of venues/organizers/partners (monospace, ~8 rows) with a hint of the expected shape, and a text input for tagline. On save: `JSON.parse` each; if parse fails or result isn't an array, set an inline error string and abort the save (don't write partial data). On success, include `venues/organizers/partners/tagline` in the edition update payload.
- [ ] **Step 3:** Verify: `npx tsc --noEmit && npm test && npm run build` → clean / pass / build succeeds. Self-review: invalid JSON blocks save with a visible error; valid JSON round-trips. Note in report: needs Firebase Auth at runtime (Task 8 exercises it).
- [ ] **Step 4:** Commit — `feat(admin): edit edition venues/organizers/partners/tagline (JSON editors)`

---

### Task 6: Wire public components to read edition content

**Files:** Modify `components/public/VenuesSection.tsx`, `components/public/PartnersSection.tsx`, `app/(public)/organizers/page.tsx`, `components/public/HeroSection.tsx`.

Context: Each component currently hardcodes its list/copy. Switch each to read from `useCurrentEdition().edition` (the hook in `lib/edition.tsx`), falling back to the existing hardcoded array/string when the edition field is absent/empty. This makes them admin-driven without breaking the pre-migration edition doc.

- [ ] **Step 1:** `VenuesSection`: read `edition?.venues`; if non-empty, render from it; else keep the current hardcoded venues as the fallback constant. Same flag/structure as today.
- [ ] **Step 2:** `PartnersSection`: read `edition?.partners`; render from it when non-empty, else fallback to a (now NEG-neutral) hardcoded default. Remove any Porto-specific sponsor names from the fallback.
- [ ] **Step 3:** `organizers/page.tsx`: read `edition?.organizers` for the STAFF list; fallback to current. (Note: this is a server component — if it can't use the client hook, convert the STAFF list into a small `'use client'` child component that uses the hook, leaving the page server-rendered.)
- [ ] **Step 4:** `HeroSection`: use `edition?.tagline` for the tagline line when present, else current copy.
- [ ] **Step 5:** Verify: `npx tsc --noEmit && npm test && npm run build` → clean / pass / build succeeds. Self-review: with no edition fields set, output is identical to today; with fields set, they drive the UI.
- [ ] **Step 6:** Commit — `feat(public): venues/partners/organizers/tagline read from edition (admin-driven)`

---

### Task 7: Static export config + Firebase Hosting

**Files:** Modify `next.config.ts`, `firebase.json`, `.firebaserc`; create `app/(public)/sports/[sportId]/page.tsx` server wrapper + move client body to a sibling client component.

Context: `next.config.ts` is `output:'standalone'`. `sports/[sportId]/page.tsx` is currently a `'use client'` page — static export of a dynamic route needs `generateStaticParams`, which can only be exported from a server component. So split: a server `page.tsx` that exports `generateStaticParams()` returning the canonical sport slugs and renders the client body, plus the existing client logic moved into `SportPageClient.tsx` (`'use client'`). Static export also disables the Image optimizer → set `images.unoptimized`.

- [ ] **Step 1:** `next.config.ts`: change `output:'standalone'` → `output:'export'`; add `images:{ unoptimized:true, remotePatterns:[...] }` (keep the existing firebasestorage remotePattern).
- [ ] **Step 2:** Split the sport page: create `app/(public)/sports/[sportId]/SportPageClient.tsx` with `'use client'` containing the current page component body (rename default export to `SportPageClient`, accept `sportId` prop from `params`). Replace `page.tsx` with a server component that:
```tsx
import SportPageClient from './SportPageClient';
export function generateStaticParams() {
  return ['sp-futsal', 'sp-volleyball', 'sp-basket', 'sp-beach'].map((sportId) => ({ sportId }));
}
export default async function Page({ params }: { params: Promise<{ sportId: string }> }) {
  const { sportId } = await params;
  return <SportPageClient sportId={sportId} />;
}
```
(Adjust the slug list to match the actual seeded sport ids in `lib/seed.ts`.)
- [ ] **Step 3:** `firebase.json`: add a `hosting` block:
```json
"hosting": { "public": "out", "ignore": ["firebase.json", "**/.*", "**/node_modules/**"], "cleanUrls": true }
```
`.firebaserc`: change `"default": "ieg-esn"` → `"default": "neg-app-test"`.
- [ ] **Step 4:** Verify the export builds: `npx tsc --noEmit && npm test && npm run build` → build succeeds AND emits an `out/` directory with `index.html` and `sports/sp-futsal/index.html` (confirm `ls out/sports`). Fix any "page couldn't be statically exported" errors (a component using a dynamic-only API).
- [ ] **Step 5:** Commit — `feat(deploy): static export to Firebase Hosting (out/), split sport page for generateStaticParams`

---

### Phase A (main-agent driven): Layout review/fix with impeccable

Not a TDD subagent task — driven interactively by the main agent after Tasks 1–7.

- [ ] Install: `npx impeccable install` (adds `/impeccable` commands to the project). `npx impeccable init` and provide NEG brand context (neon/pixel aesthetic, Cesenatico, the `--neg-*` palette + typography from `globals.css`).
- [ ] Run `/impeccable audit` + `/impeccable critique` on: home, `sports/[sportId]`, `overall`, `schedule`, `organizers`, and the admin dashboard.
- [ ] Apply the flagged visual fixes (spacing, hierarchy, contrast, bracket/podium polish). Visual only — no new features, no behavior change.
- [ ] After fixes: `npm run build` green; commit — `style: impeccable layout audit fixes`.

### Phase F (main-agent driven): Deploy + full QA via Chrome DevTools MCP

- [ ] Deploy: `npm run build` then `firebase deploy --only hosting --project neg-app-test`. Capture the hosting URL.
- [ ] Install MCP: `claude mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest`. If its tools aren't callable, tell the user to `/mcp` reconnect (or restart), then continue. Fallback: playwright-core+Chrome harness from the prior session.
- [ ] **Admin ops** (logged in as `neg-admin@test.local`): login; create + edit a sport (groups/statType/win/draws/advancing); add/edit a section/team; enter a match result for a goal sport AND set-scores for a set sport; run the draw; recompute standings; edit the edition (incl. the new venues/organizers/partners JSON). Verify each persists + reflects on the public side.
- [ ] **User flows:** home (hero/leaderboard/sports/schedule/partners/venues), sport page (group standings, advancing highlight, bracket PI/QF/SF/F/3rd, podium), overall (PPG ranking + points legend), schedule, organizers. Verify NEG branding, no IEG strings, set scores render.
- [ ] Report results (pass/fail per flow) to the user. Flag the Functions/Blaze item (auto-recompute) as the only deferred piece.

---

## Self-Review
- **Spec coverage:** A→Phase A; B→Tasks 2,3 (+1 PDFs); C→Tasks 4,5,6; D→Task 1; E→Task 7+Phase F deploy; F→Phase F. All workstreams covered.
- **Placeholders:** Tasks 1–3,7 give exact commands/code. Tasks 4–6 follow the established large-existing-file pattern (precise requirements + context, not full re-listings) as in prior phase plans. No "TODO/TBD".
- **Type consistency:** New `Edition` fields (Task 4) named identically where consumed (Tasks 5,6): `venues/organizers/partners/tagline`. `generateStaticParams` slug list (Task 7) must match `lib/seed.ts` sport ids — Step 2 says to verify against seed.
- **Order:** cleanup (1) → rebrand (2,3) → modularity (4,5,6) → deploy split (7) → layout (A) → deploy+test (F). Each task independently green.
