# National Erasmus Games
## Website & Admin Panel — Project Brief

*Prepared by ESN Cesenatico · Stack: Next.js + Firebase*

---

## 1. Overview

The National Erasmus Games (NEG) is a multi-sport event held annually for members of the Erasmus Student Network. Each edition brings together hundreds of participants from ESN sections across Europe to compete in sports such as 3x3 basketball, futsal, volleyball and athletics.

We need a public-facing website that (a) presents the event clearly before it starts, and (b) shows live standings, results and brackets during the competition. The site must be paired with a lightweight admin panel that allows a single organiser to add sports, register teams, record match results and publish standings without touching code or the database directly.

The emphasis is on speed of delivery and polish: this is not a complex platform. It is a clean, well-designed informational site with a scoring backend. Build it simple, build it fast, build it well.

---

## 2. Goals & Non-Goals

### In scope

- Public website with event information (dates, location, venues, schedule).
- Match results and brackets, updated as the event progresses.
- Admin panel (authenticated) to manage sports, teams, matches and results.
- Responsive design — most attendees will check results on mobile during the event.

### Out of scope (for this version)

- Participant registration / ticketing / payments.
- Accommodation or travel booking.
- Public user accounts, comments, social features.
- Native mobile apps — responsive web is enough.
- Automated score ingestion from external systems.

---

## 3. Users

### Public visitors

Erasmus students, ESN volunteers and section members who want to know when and where the event is happening, check the schedule, and follow scores and standings. No login required.

### Admin

A single organiser from ESN Cesenatico. Logs in with email + password. Can do everything: create the edition, add sports, register teams, create matches, enter results, publish standings. No tiered roles in this version — simpler is better.

---

## 4. Public Website

The public site is four pages. Keep it minimal and fast.

### 4.1 Home

- Hero with edition name, host city, dates and a short tagline.
- Countdown to the opening ceremony (before the event) / "Live now" badge (during).
- Quick links: Schedule, Standings, Sports.

### 4.2 Event info

- Full schedule grouped by day, with venue and time for each match.
- Venue list with address and map embed.
- Participating ESN sections (list with country flags).
- Practical info block (free-text, markdown-style, editable from admin).

### 4.3 Standings

- Overall leaderboard: one row per section, points aggregated across all sports.
- Per-sport standings: tab or filter to switch between sports.
- Update timestamp shown clearly ("Last updated 2 min ago") so people trust the data.
- Auto-refresh every 30s during the event window, or on Firestore snapshot if using real-time listeners.

### 4.4 Results & brackets

- Per-sport results page listing matches: finished, live and upcoming.
- For knockout sports: bracket visualisation. For group stages: group tables + fixtures.
- A "live" match is highlighted and shows the current score.

---

## 5. Admin Panel

The admin panel lives under `/admin` and is protected by Firebase Authentication. Once logged in, the admin lands on a dashboard with cards for each management area.

### 5.1 Edition management

- Create/edit the current edition: year, host city, start/end dates, description, cover image.
- Toggle "event status": upcoming, live, finished. This drives UI state on the public site.

### 5.2 Sports management

- Add a new sport with: name, icon, format (group stage, knockout, round-robin, individual/athletics).
- Define scoring rules per sport — critically, how placements translate into overall points (e.g. 1st = 10 pts, 2nd = 7, 3rd = 5, participation = 1). These values must be editable, not hardcoded.
- Activate / deactivate sports without deleting them.

### 5.3 Teams / sections

- Add a participating ESN section: name, country, flag, logo.
- Assign sections to each sport they are competing in (a section may not compete in every sport).

### 5.4 Matches & results

- Create a match: sport, teams (or participants for athletics), date/time, venue, stage (group A, semi-final, final...).
- Record result: final score, or per-set scores where relevant. For athletics: placements and times.
- Mark a match as live, then finished. While live, the admin can push score updates and they propagate to the public site.
- Edit / correct a past result (mistakes happen). An audit log of changes is nice-to-have.

### 5.5 Standings

- Standings are computed automatically from match results and the per-sport scoring rules.
- Admin can preview standings before publishing, and manually override a row if needed (edge case, but useful).

---

## 6. Technical Stack

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS. Deploy to VPS using docker.
- **Backend:** Firebase — Firestore (data), Authentication (admin login), Cloud Functions (standings computation)
- **Realtime:** Firestore `onSnapshot` listeners for live standings and live matches — no polling needed.
- **Admin UI:** Same Next.js app, routes under `/admin`, gated by Firebase Auth.

---

## 7. Design & UX

The design language should match ESN: clean, young, European. Use the ESN colour palette (cyan, magenta, green, orange) as accents, not as fills. White background, strong typography, generous whitespace.

- Mobile-first. Assume most traffic during the event is on phones, often on slow Wi-Fi.
- Standings and live matches must be readable at a glance — large numbers, clear section flags.
- No dark patterns, no cookie-banner theatrics. Plausible handles analytics without cookies.
- Accessibility: semantic HTML, sufficient contrast, keyboard navigation on admin forms.

---

## 8. Suggested Milestones

| Milestone | Scope | Target |
|---|---|---|
| **M1 — Foundations** | Next.js + Firebase project set up, auth, basic public pages with static content. | Week 1 |
| **M2 — Admin CRUD** | Editions, sports, sections, matches manageable from `/admin`. | Week 2 |
| **M3 — Standings engine** | Automatic standings from match results, per-sport and overall. | Week 3 |
| **M4 — Live mode** | Live match status, real-time updates on public site, polish pass. | Week 4 |
| **M5 — Launch** | Content loaded, QA on mobile, deploy to production. | Pre-event |

---

- Hosting: We have a VPS where we'll be hosting through docker
- The website should be English-only
