# NEG Scoring & Competition Rules

Reference for the scoring and competition structure implemented on the site.
Aligned with the **NEG Rulebook 2025-12-14** and the choices the OC made for
this edition.

The single source of truth in code is [`lib/scoring/`](lib/scoring/) —
this document mirrors its behaviour. If a discrepancy appears, the code wins
and this doc should be updated.

---

## 1. Sports & format

Every sport runs the same shape: **group stage → knockout → final + 3rd-place
playoff**. Internally the `Sport.format` field is the single value
`'group-knockout'`.

The sports, the number of groups, their labels, and how many teams advance are
all **edition data** (`sports/{id}` documents) — nothing here is hard-coded. The
2026 edition runs **four** sports: futsal, volleyball, basketball (3x3) and
beach volleyball. Group labels follow each sport's `groups` array — a numbered
draw (`Group 1…N`) or a lettered one (`Group A…D`); the admin matches form reads
those labels directly, so any count/labelling works without code changes.

**Advancement to the knockout** is distributed across groups from the sport's
configured `advancing` size — `perGroup = floor(advancing / groupCount)` with
the remainder spread across groups (see [`advancingSectionIds`](lib/scoring/advance.ts)).
With enough entrants the knockout adds earlier rounds — **play-in (`PI`)** and
**quarter-finals (`QF`)** — ahead of the semi-finals.

---

## 2. Match stages (controlled vocabulary)

Every match's `stage` field uses one of these values. The admin matches page
enforces it through a `<select>`; legacy free-text values are preserved but
should be migrated.

| Stage             | Meaning                          |
| ----------------- | -------------------------------- |
| `Group 1…N` / `A…D` | Group-stage match (label from the sport's `groups`) |
| `PI`              | Play-in (pre-quarter-final)      |
| `QF`              | Quarter-final                    |
| `SF`              | Semi-final                       |
| `F`               | Final                            |
| `3rd`             | 3rd-place playoff (between SF losers) |

---

## 3. Group stage

### Match points

| Result | Points |
| ------ | ------ |
| Win    | 3      |
| Draw   | 1      |
| Loss   | 0      |

Applied across every sport this edition. Only **finished** matches count;
live and upcoming matches don't accumulate yet.

### Tiebreakers (in order)

1. Group-stage points.
2. Score difference (`scoreFor − scoreAgainst`).
3. Score for.
4. Section name (alphabetical, deterministic fallback).

Sections that haven't played a finished match yet still appear in the
standings table with zeros, so the public table is always complete.

> **Futsal note** — the schedule is partial (each team plays 4 of the other
> 6), so teams have **different totals of `Played`**. The public table shows
> the `P` column prominently so this is obvious.

---

## 4. Knockout & placements

Final placements (1st through 5th-tied) are derived **automatically** from
match outcomes. The admin never enters placements by hand.

### How placements are determined

| Placement | Source                                                              |
| --------- | ------------------------------------------------------------------- |
| 1st       | Winner of the `F` match (once finished).                            |
| 2nd       | Loser of the `F` match.                                             |
| 3rd       | Winner of the `3rd` match.                                          |
| 4th       | Loser of the `3rd` match.                                           |
| 3rd (tied)| If `3rd` isn't finished yet but both `SF`s are, **both SF losers** share placement 3 transiently. |
| 5th (tied)| Every section participating in the sport that does **not** appear in any `SF`/`F`/`3rd` match. |

In sports scored by sets (`statType: 'sets'`), the winner of the `F`, `3rd` and `SF`
matches is the side that **won more sets**, not the side with more total points
(the same rule as the group tables and the public podium). A match with no set data
falls back to its scores.

Sections still alive but without a determined slot (e.g., the Final hasn't
been played) have `placement: undefined` and earn 0 points until decided.

### Why we stop at 5th-tied

The rulebook explicitly allows shortening the table "in case the competition
system does not have enough athletes or rounds." For these sports the
group stage doesn't run a true repêchage and some schedules are partial,
so a finer 5th/6th split would be unreliable. We award placement 5 (tied) to
everyone eliminated in the group stage and leave 6th unfilled.

### Repêchage

The rulebook mentions repêchage; in this edition that's implemented as the
**3rd-place playoff** between the two SF losers (the `3rd` match). There is
no secondary loser-bracket UI.

---

## 5. NEG points (final placement → overall points)

The fixed table from the rulebook:

| Placement | Points |
| --------- | ------ |
| 1st       | 9      |
| 2nd       | 6      |
| 3rd       | 4      |
| 4th       | 3      |
| 5th       | 2      |
| 6th       | 1      |
| 7th+      | 0      |

Each team's NEG points per sport are the value for its derived placement.
Overall NO ranking is the **sum of NEG points across all sports**. The
overall leaderboard ties are broken alphabetically by section name (a
deterministic fallback only — the rulebook doesn't dictate a tiebreaker for
total points).

### NO (National Organisation) handling

The rulebook talks about NOs. **In this edition each ESN section is its own
NO** — ESN Rome and ESN Italy score independently; they are not aggregated
by country. The code still routes points through an NO function so the
rulebook's "best-team-per-NO" rule can be activated later without a rewrite.

### Cascade rule (rulebook: "the following NO")

If an NO ever fields multiple teams in one sport, only its **best-placed**
team scores. Every NO behind a filtered duplicate is **promoted by one slot**
of the NEG table:

> Example from the rulebook — ESN Colombia takes 1st and 2nd, ESN Australia
> takes 3rd. Colombia gets 9 (1st-slot), Australia gets **6** (2nd-slot, not
> 4) because the 2nd slot was "consumed" by a filtered Colombia team.

This is unused for now because each section = its own NO, but the logic is
in [`awardPointsForSport`](lib/scoring/points.ts) and unit-tested.

### Tie rule

If two NOs share a raw placement, both get the points for **that** placement;
the next slot is vacant.

> Example from the rulebook — Colombia and Australia tie for 1st with 19
> points each, South Africa is at 3rd with 12. There is no 2nd place.

---

## 6. What the rulebook covers but we don't enforce

These are admin-discretion / informational, not encoded in the system:

- **Mixed-gender team requirement** (1/3 minimum opposite gender on the field).
- **ESNer ratio** in teams (max half ESN volunteers).
- **Athletics / individual disciplines** — not used this edition.
- **Schedule publication deadlines** (e.g., agenda 7 days before).

---

## 7. Tested scenarios

The following are exercised by [`points.test.ts`](lib/scoring/points.test.ts)
(`pointsFor` + `awardPointsForSport`):

- `pointsFor` returns the exact rulebook table values; 0 for placements > 6
  and for `undefined`.
- No-cascade case: 6 distinct sections at placements 1, 2, 3, 4, 5, 5 →
  9 / 6 / 4 / 3 / 2 / 2.
- Cascade case: same NO at 1st and 2nd, second NO at 3rd → 9 and **6**
  (promoted from 4 because the 2nd slot was consumed by the filtered duplicate).
- Tie case: two NOs tied at 1st, third NO at 3rd → 9 / 9 / 4 (the 2nd slot
  stays vacant).

---

## 8. Where to look in the code

| Concern                             | File                                              |
| ----------------------------------- | ------------------------------------------------- |
| Points table, group standings, placement derivation, NO cascade | [`lib/scoring/`](lib/scoring/) |
| Standings recompute (client-side)   | [`lib/recomputeStandings.ts`](lib/recomputeStandings.ts) |
| Which knockout slots get which team (pure plan; the Function only writes it) | [`lib/scoring/knockouts.ts`](lib/scoring/knockouts.ts) |
| Standings recompute (Cloud Function safety-net) | [`functions/src/index.ts`](functions/src/index.ts) |
| Match stage vocabulary (admin)      | [`app/admin/matches/matches.helpers.ts`](app/admin/matches/matches.helpers.ts) (`KNOCKOUT_STAGES`, enforced by the stage `<select>` in `MatchFormModal.tsx`) |
| Public per-sport group + bracket + podium | [`app/(public)/sports/[sportId]/`](app/(public)/sports/[sportId]/) |
| Public overall standings + NEG legend | [`app/(public)/overall/page.tsx`](app/(public)/overall/page.tsx) |
| Demo seed (13 futsal / 13 volley / 11 basket / 14 beach-volley teams, all matches) | [`app/admin/seed/seed.ts`](app/admin/seed/seed.ts) |

A fuller feature → code map lives in [`docs/FEATURES.md`](docs/FEATURES.md).
