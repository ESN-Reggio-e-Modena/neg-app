# Phase 3 — NEG Branding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** Rebrand the public + admin surfaces from IEG (ESN Porto) to NEG 2026 (ESN Italy, Cesenatico): copy, titles, footer/nav, the rulebook PDF link, and venue/city content. Asset-dependent items (NEG logo image, partner logos, volunteer photos) are out of scope — flagged for the user to supply.

**Architecture:** Pure text/content edits — no logic. Verified by `tsc`/`build`/`tests` (app can't run here — no Firebase keys); rendering needs the user's manual QA.

## Global Constraints
- Replace user-facing copy: "International Erasmus Games" → "National Erasmus Games"; "IEG" → "NEG"; "ESN Porto" → "ESN Italy"; "Porto"/"Portugal" host references → "Cesenatico"/"Italy".
- DO NOT rename the `--ieg-*` CSS variables or `ieg-*` class names or code identifiers/comments (huge, risky, zero user-facing value). Only visible strings change.
- DO NOT fabricate assets: leave `/logo.png`, partner logos, and volunteer photos as files; flag for replacement. Don't invent NEG sponsors.
- English-only. No test changes expected (29/29 must stay green). Frequent commits.

---

### Task 1: Copy sweep (IEG → NEG)

**Files (visible-string edits only):** `app/layout.tsx`, `app/(public)/page.tsx`, `app/admin/page.tsx`, `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `app/admin/edition/page.tsx`, `app/admin/sports/page.tsx`, `components/Navbar.tsx`, `components/Footer.tsx`, `components/public/HeroSection.tsx`, `components/public/PartnersSection.tsx`, `app/(public)/schedule/page.tsx`, `app/(public)/organizers/page.tsx`, `components/public/ScheduleSection.tsx`.

Specific replacements:
- `app/layout.tsx` + `app/(public)/page.tsx`: metadata title/description "International Erasmus Games"→"National Erasmus Games"; "for the IEG"→"for the NEG".
- `app/admin/page.tsx`: `IEG ${edition.year}`→`NEG ${edition.year}`; "Manage the International Erasmus Games"→"…National Erasmus Games".
- `app/admin/layout.tsx`: sidebar `IEG Admin`→`NEG Admin`; alt "IEG"→"NEG".
- `app/admin/login/page.tsx`: "International Erasmus Games"→"National Erasmus Games"; "ESN Porto organisers only"→"ESN Italy organisers only"; alt "IEG"→"NEG".
- `app/admin/edition/page.tsx`: `IEG {e.year}`→`NEG {e.year}`.
- `app/admin/sports/page.tsx`: "All sports follow the IEG group-stage → knockout format."→"…the NEG group-stage → knockout format."; "Scoring is fixed by the IEG Rulebook 2025 …" → "Scoring follows the NEG 2026 Rulebook …"; eyebrow "IEG Rulebook 2025"→"NEG 2026 Rulebook". (Leave the now-editable points table behavior from Phase 2b-2 intact; only the prose changes.)
- `components/Navbar.tsx`: the `IEG` wordmark span → `NEG`.
- `components/Footer.tsx`: "International Erasmus Games"→"National Erasmus Games"; "Organised by ESN Porto. …"→"Organised by ESN Italy. …"; "© … IEG · All rights reserved"→"© … NEG · All rights reserved"; "Porto · Portugal"→"Cesenatico · Italy"; alt "IEG"→"NEG".
- `components/public/HeroSection.tsx`: "International Erasmus Games"→"National Erasmus Games".
- `components/public/PartnersSection.tsx`: "The International Erasmus Games Porto 2026 is proudly supported by"→"The National Erasmus Games Cesenatico 2026 is proudly supported by". (Leave the partner logo array as-is; see Task 3 note.)
- `app/(public)/schedule/page.tsx`: title "Schedule · IEG Porto 2026"→"Schedule · NEG Cesenatico 2026".
- `app/(public)/organizers/page.tsx`: title/description/headings "IEG Porto 2026"→"NEG Cesenatico 2026"; "International Erasmus Games Porto 2026"→"National Erasmus Games Cesenatico 2026". (Leave volunteer names/photos for Task 3.)
- `components/public/ScheduleSection.tsx`: banner "IEG Porto 2026"→"NEG Cesenatico 2026" (leave the illustration + alt for Task 3).

- [ ] **Step 1:** Make all replacements above. Grep `grep -rn "IEG\|International Erasmus Games\|ESN Porto"` over `app/ components/` afterward (excluding `ieg-`/`--ieg`/comments) to confirm none of the targeted visible strings remain.
- [ ] **Step 2:** `npx tsc --noEmit && npm test && npm run build` → clean / 29 pass / TS-compiles (prerender Firebase-key failure pre-existing).
- [ ] **Step 3:** Commit — `feat(branding): NEG copy across public + admin (IEG→NEG, Porto→Cesenatico)`

---

### Task 2: NEG rulebook PDF

**Files:** add `public/rules/NEG 2026 Rulebook.pdf`; modify `app/(public)/sports/[sportId]/page.tsx`, `app/(public)/overall/page.tsx`.

- [ ] **Step 1:** Copy the NEG rulebook into public:
```bash
cp "National_Erasmus_Games_Italy_Migration/Rulebook - NEG 2026.pdf" "public/rules/NEG 2026 Rulebook.pdf"
```
- [ ] **Step 2:** In `app/(public)/sports/[sportId]/page.tsx`, simplify `getSportRulesPdf` to return `'/rules/NEG 2026 Rulebook.pdf'` for ALL sports (one combined NEG rulebook covers futsal/volleyball/street-basket/beach-volley). Update the inline rulebook link href (~line 602) and its label "IEG 2026 Sports Rulebook"→"NEG 2026 Rulebook".
- [ ] **Step 3:** In `app/(public)/overall/page.tsx`, update the rulebook link href (~line 215) to `'/rules/NEG 2026 Rulebook.pdf'` and the "IEG Rulebook · Points per placement" / "IEG 2026 Sports Rulebook" labels to "NEG 2026 Rulebook …".
- [ ] **Step 4:** `npx tsc --noEmit && npm run build` → clean. (Old `IEG 2026 *.pdf` files may stay in public/rules unused — harmless; do not delete.)
- [ ] **Step 5:** Commit — `feat(branding): link the NEG 2026 rulebook PDF for all sports`

---

### Task 3: Cesenatico content (venues, schedule art, OC contacts)

**Files:** `components/public/VenuesSection.tsx`, `components/public/ScheduleSection.tsx`, `app/(public)/organizers/page.tsx`.

- [ ] **Step 1: Venues.** In `VenuesSection.tsx` `VENUE_QUERIES`, replace the Porto venue entries with the NEG Cesenatico venues used by the seed (`lib/seed.ts` venue names): map "Pala Cesenatico" → "Pala Cesenatico, Cesenatico, Italy"; "Centro Sportivo Ponente Giorgio Ghezzi" → its Cesenatico address; "EuroCamp Cesenatico" → "EuroCamp, Cesenatico, Italy". Change the fallback `edition?.city ?? 'Porto'` → `?? 'Cesenatico'`. (Confirm the exact venue strings against `lib/seed.ts` so the map keys match what matches store.)
- [ ] **Step 2: Schedule art.** In `ScheduleSection.tsx`, update the illustration `alt` "Porto — Douro riverbank …" → a Cesenatico-appropriate alt (e.g. "Cesenatico — Adriatic seaside illustration"). Leave the image `src` as-is (asset swap is the user's; flag it).
- [ ] **Step 3: OC contacts.** In `organizers/page.tsx`, replace the volunteer/OC names with the NEG First Contact Centre from the Survival Guide where the page lists the OC: Vittoria Olivero, Nicola Zatti, Andrea Damone, Gaia Dalfino. Only change names/roles you can confidently map; leave photo `src` paths pointing at existing files (flag that NEG photos must be supplied). If the page's data shape makes partial edits risky, change only the page title/heading copy (already done in Task 1) and REPORT that the volunteer roster needs real NEG data — do not invent a full roster.
- [ ] **Step 4:** `npx tsc --noEmit && npm run build` → clean.
- [ ] **Step 5:** Commit — `feat(branding): Cesenatico venues + schedule alt + OC contacts`

---

## Self-Review
- Coverage: copy → Task 1; rulebook → Task 2; venues/city/OC → Task 3. CSS tokens/identifiers intentionally untouched.
- No placeholders in code; Task 3 explicitly allows reporting-instead-of-inventing for the volunteer roster.
- Verification honesty: all tsc/build verified only; **manual QA + asset replacement required** (NEG `logo.png`, partner logos, volunteer photos, schedule illustration, exact venue addresses).

## Deferred / user-supplied
- NEG logo image (`/logo.png`), partner/sponsor list + logos, volunteer photos, schedule hero illustration — replace the asset files; code references already point at the paths.
- Optional later: rename `--ieg-*` design tokens to `--neg-*` (cosmetic, repo-wide, no user-facing change) — not worth the churn now.
- Phase 2b-3 engineering items (see memory).
