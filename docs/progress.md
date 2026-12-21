# Rota — build tracking sheet

Living record of what is built, what was decided and why, and what comes next.
Update this file at the end of every working step, before committing.

Last updated: 2026-12-21
Current phase: **Phases 1 and 2 complete and hardened. Next: Phase 3 — persistence (Drizzle + Neon).**

> **Honest status:** 2 of 9 phases are built. There is no database, no auth, no
> web UI, no mobile app and nothing deployed. The engine and the API are solid
> and tested; the rest of the assignment is not started.

---

## 1. Context in one screen

Take-home assignment for Lifology. Build "Rota": generates a fair, explainable
monthly on-call rota for a support team spread across India, the Gulf, Europe
and the US, respecting each member's local timezone and local public holidays.

- **Lead** uses the **web** app: manage members, pick month + coverage, generate, audit fairness.
- **Engineer** uses the **mobile** app: own shifts in local time, team rota, request swaps.
- A swap applies **only** when the other engineer accepts.
- **Rota logic lives in the API only.** Clients never compute fairness or swap impact.

Source documents (kept outside this repo, in the parent folder):
`Original Assignment Brief.pdf`, `Rota Assignment Analysis and PRD.docx`, `rota-docs/`.

### Non-negotiable stack

| Part    | Requirement                                               |
| ------- | --------------------------------------------------------- |
| Repo    | one public monorepo, normal (non-squashed) commit history |
| API     | Bun + Hono + tRPC                                         |
| Web     | Next.js                                                   |
| Mobile  | React Native (Expo)                                       |
| Shared  | web and mobile consume the same tRPC router types         |
| Hosting | API and web public, free tier, web calls the deployed API |

### Deadline reality

Brief received 3+ days before 2026-12-21, so the deadline is roughly **24–26 Dec 2026**.
Budget is ~8 focused hours. Scope is compressed: engine and web get the full
budget, mobile gets exactly the four screens the brief lists, everything else
goes to ASSUMPTIONS.md under "Not done" with a plan.

---

## 2. Phase status

| #   | Phase                                | Status      | Notes                                                                             |
| --- | ------------------------------------ | ----------- | --------------------------------------------------------------------------------- |
| 0   | Prep: Bun, versions, repo skeleton   | **done**    | Bun 1.5.0 installed via npm -g                                                    |
| 1   | Monorepo + API skeleton              | **done**    | Hono + tRPC live, `/health` and `rota.generate` verified against a running server |
| 2   | Rota engine (`packages/rota-engine`) | **done**    | 40 tests pass, typecheck clean                                                    |
| 3   | Persistence, members, seed           | **next**    | Drizzle + Neon Postgres; `HolidayStore` interface already exists for the cache    |
| 3.5 | Deploy thin slice early              | not started | catch hosting problems before hour 8                                              |
| 4   | Auth and roles                       | not started | Better Auth inside the Hono API                                                   |
| 5   | Web app                              | not started | design tokens first                                                               |
| 6   | Swaps                                | not started | preview + accept, atomic apply                                                    |
| 7   | Mobile app                           | not started | four screens only                                                                 |
| 8   | Deploy finalise                      | not started | smoke test on prod                                                                |
| 9   | README, ASSUMPTIONS, submission      | not started |                                                                                   |

---

## 3. Decisions log

Every row here must end up in `ASSUMPTIONS.md` with its one-line why.

| #   | Decision                                                                                                                                               | Why                                                                                                                                                          | Phase |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| D1  | Repo lives in `rota/`, source PDFs/PRD stay in the parent folder                                                                                       | keeps the assignment brief out of the public repo                                                                                                            | 0     |
| D2  | Bun installed with `npm install -g bun` (v1.5.0)                                                                                                       | Windows host already had Node; avoids the PowerShell installer                                                                                               | 0     |
| D3  | Auth: **Better Auth**, self-hosted inside the Hono API                                                                                                 | no fourth vendor, no external free tier that can lapse inside the 14-day window; has a Drizzle adapter and an Expo plugin with SecureStore                   | 4     |
| D4  | Database: **Neon Postgres** + Drizzle                                                                                                                  | data must survive API restart; Render's disk is ephemeral on the free tier, so a local SQLite file is unsafe                                                 | 3     |
| D5  | Hosting: **web → Vercel, API → Render, DB → Neon**                                                                                                     | all free tiers, user's explicit choice; cold starts documented                                                                                               | 3.5   |
| D6  | Shift model: one primary per day block, day boundary in a configurable reference timezone (default UTC)                                                | simple and easy to explain; follow-the-sun goes under "Not done"                                                                                             | 2     |
| D7  | Weekend is decided per country, not globally. SA/QA/KW/BH/OM/YE/IL = Fri–Sat, **AE = Sat–Sun** (changed Jan 2022), everyone else Sat–Sun               | "the same people get weekends" is only fair if weekend means the member's own weekend                                                                        | 2     |
| D8  | Night shift = starts 00:00–05:59 in the **member's own** zone; scored as a penalty, not a hard block                                                   | directly answers the "paged at 3 am" complaint without making slots unfillable                                                                               | 2     |
| D9  | Holidays are keyed by the member's **local** calendar date, not the UTC date                                                                           | a shift at 23:00 UTC can be the next day in Asia/Kolkata                                                                                                     | 2     |
| D10 | Slots are built from real day boundaries in the reference zone, splitting actual elapsed ms                                                            | a DST day is 23 or 25 hours, not 24                                                                                                                          | 2     |
| D11 | Cost weights are explicit and exported (`defaultWeights`)                                                                                              | makes the "why this person" explanation auditable and testable                                                                                               | 2     |
| D12 | The night term scores **nights already carried**, not a flat penalty per night slot                                                                    | see "The night-shift finding" below — a flat penalty skewed total shifts badly                                                                               | 2     |
| D13 | Unfillable slots are left **open with a reason**, never force-filled                                                                                   | the brief asks us to be honest about coverage; a silent rule break destroys trust                                                                            | 2     |
| D14 | Fairness is a weighted **spread score** (max − min on shifts, weekends, nights)                                                                        | one number the UI can show as "how fair is this rota"; degrades gracefully where a rule would not                                                            | 2     |
| D15 | Swap preview recomputes fairness on a **copy** and returns before/after                                                                                | the API must own this; clients only display it                                                                                                               | 2     |
| D16 | **Nager.Date does not cover IN, AE, SA, QA, KW or OM.** Built-in fixed-date fallback + lead-entered manual dates, with the source reported per country | see "The holiday coverage finding" below; the brief's suggested API misses the exact regions it names                                                        | 1     |
| D17 | The fallback holds **fixed-date national holidays only**; lunar holidays (Eid etc.) are deliberately omitted and flagged for the lead to enter         | moon-sighting dates cannot be stated confidently a year ahead; inventing them would put wrong dates into a tool whose whole value is being right about dates | 1     |
| D18 | Only Nager's `global: true` holidays are used                                                                                                          | a Bavarian holiday is not a holiday in Berlin, and we store a country per member, not a state                                                                | 1     |
| D19 | A holiday-API failure falls back rather than failing generation                                                                                        | a lead pressing Generate should get a rota with a flag, not an error page                                                                                    | 1     |
| D20 | Spreads are measured only across members **capable** of that shift type                                                                                | see "The night-shift finding"; otherwise the headline score is permanently wrong                                                                             | 2     |
| D21 | tRPC is mounted on Hono via `@hono/trpc-server` 0.4.2                                                                                                  | the maintained adapter; peer range covers Hono 5 and tRPC 11                                                                                                 | 1     |

### Still to decide

- Holiday API gap handling: fallback source vs lead-entered manual list (Phase 3).
- Swap expiry window (Phase 6).
- Whether an uncovered slot blocks generation or is flagged (leaning: flagged). (Phase 2)
- How engineer accounts are created and linked to member records (Phase 4).

---

## 4. Repo map

```
rota/
  package.json            bun workspaces, scripts
  tsconfig.base.json      strict, shared by all packages
  docs/PROGRESS.md        this file
  docs/HANDOFF.md         how another agent picks this up
  apps/api/               Bun + Hono + tRPC            (not started)
  apps/web/               Next.js                      (not started)
  apps/mobile/            Expo                         (not started)
  packages/rota-engine/   pure scheduling + fairness   (in progress)
  packages/db/            Drizzle schema + seed        (not started)
  packages/shared/        Zod schemas, time formatting (scaffolded)
```

### Engine files

| File                 | Purpose                                                          | Status |
| -------------------- | ---------------------------------------------------------------- | ------ |
| `src/types.ts`       | Member, Slot, Assignment, Reason, FairnessReport, weights        | done   |
| `src/time.ts`        | local date/hour, per-country weekend, night check, holiday index | done   |
| `src/slots.ts`       | month slot builder, DST-safe                                     | done   |
| `src/constraints.ts` | hard rules: holiday, double-booking, consecutive cap             | done   |
| `src/scoring.ts`     | weighted cost + breakdown                                        | done   |
| `src/assign.ts`      | hardest-slot-first greedy, stable tie-break, reasons             | done   |
| `src/fairness.ts`    | per-member load, spread score                                    | done   |
| `src/swap.ts`        | hypothetical swap impact, before/after                           | done   |
| `src/index.ts`       | public surface                                                   | done   |
| `test/*.test.ts`     | 55 tests, incl. 12 invariants over 400 randomised months         | done   |

### What the invariant suite found

Hand-written tests passed while three real defects sat underneath. A randomised
suite asserting properties that must hold for _any_ input caught all three:

| Defect                                        | How it showed                                                                         | Fix                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Timezone conversions recomputed per pass      | 400 cases took **72.9s**; 8 of 11 invariants timed out                                | `FactsTable` precomputes once per member/slot → **6.2s**, ~12× faster ([ADR 0008](adr/0008-precomputed-time-facts.md))     |
| Slot edges drifted on fractional milliseconds | a DST month summed to `745.0000000000001` hours                                       | block edges rounded to whole seconds; test now compares against real elapsed time                                          |
| Open slots kept a **stale** explanation       | reason said "blocked by public holiday" when the real blocker was the consecutive cap | the retry pass's result is always kept, so notes reflect the final attempt ([ADR 0007](adr/0007-holiday-fallback-pass.md)) |

Two tests that generate a second rota per case carry an explicit 30s timeout.
Without it the suite failed 3 runs in 10 — a flaky suite is worse than none.

### API files

| File                       | Purpose                                           | Status                        |
| -------------------------- | ------------------------------------------------- | ----------------------------- |
| `src/env.ts`               | Zod-validated env, fails fast                     | done                          |
| `src/trpc.ts`              | context + `public` / `authed` / `lead` procedures | done (auth filled in phase 4) |
| `src/holidays/nager.ts`    | Nager.Date client, global-only filter             | done                          |
| `src/holidays/fallback.ts` | fixed-date list for uncovered countries           | done                          |
| `src/holidays/index.ts`    | source resolution, manual merge, cache hook       | done                          |
| `src/routers/rota.ts`      | `generate`, `previewSwap`, `holidayCoverage`      | done                          |
| `src/index.ts`             | Hono server, CORS, tRPC mount                     | done                          |
| `test/holidays.test.ts`    | 15 tests, fetch mocked                            | done                          |

Verified on 2026-12-21: `bun test` → **58 pass, 0 fail** across 5 files;
`bunx tsc --noEmit` → clean in both packages; a real `rota.generate` call
against a running server returned a full March 2026 rota with
`spreadScore 4`, `openSlots 0`.

---

## 5. Pinned dependency versions

Checked against npm on 2026-12-21, not from memory:

| Package                                                | Version          |
| ------------------------------------------------------ | ---------------- |
| bun                                                    | 1.5.0            |
| hono                                                   | 5.0.4            |
| @trpc/server, @trpc/client, @trpc/tanstack-react-query | 11.37.2          |
| better-auth                                            | 1.7.31           |
| drizzle-orm / drizzle-kit                              | 0.45.4 / 0.31.11 |
| @neondatabase/serverless                               | 1.2.2            |
| luxon                                                  | 3.7.2            |
| zod                                                    | 4.6.7            |
| next                                                   | 16.5.3           |

---

## 6. Approach notes

### Rota algorithm

Deterministic greedy with hard-constraint filtering and a weighted cost score —
chosen over a constraint solver because it is explainable, testable in an hour,
and fits the time budget.

1. Build slots for the month from the coverage config.
2. Index holidays per `COUNTRY:YYYY-MM-DD`.
3. Order slots **hardest first** (fewest eligible candidates, then weekends and
   holidays) so easy weekdays do not consume the fair share.
4. For each slot, filter out members failing a hard rule.
5. Score survivors; lower cost wins; tie-break on member id for determinism.
6. Record a structured `Reason`: everyone considered, who was blocked and by
   what, and the winner's cost breakdown.
7. If nobody passes, leave the slot open with a reason — never break a hard rule silently.

### Hard constraints (cannot be traded)

own local public holiday · already assigned to an overlapping slot · consecutive-day cap · inactive member.

### Soft goals (the cost function)

total shifts · weekend shifts · holiday shifts · night shifts · rest shortfall since last shift.

### The holiday coverage finding (this is the brief's hidden test)

Checked against `https://date.nager.at/api/v3/AvailableCountries` on 2026-12-21:
it lists **204 countries but not India, the UAE, Saudi Arabia, Qatar, Kuwait or
Oman**. Bahrain is covered; Germany, the US and the UK are covered.

The brief says the team sits in "India, the Gulf, Europe and the US" and then
suggests Nager.Date. Two of those four regions are not covered. The line
_"if your chosen API does not cover a member's country, handle it in a way you
can defend and note it in ASSUMPTIONS.md"_ is clearly pointed at exactly this.

How it is handled, in `apps/api/src/holidays/`:

1. Ask Nager which countries it supports (cached per run).
2. Supported → fetch, keep only `global: true` public holidays.
3. Unsupported, or the fetch fails → built-in fixed-date national list.
4. The lead's manually entered dates are merged on top.
5. **Every country reports its source** (`nager` | `builtin` | `manual` | `none`)
   with a human-readable note, so the web UI can flag which countries the lead
   still needs to top up instead of quietly pretending coverage is complete.

The built-in list deliberately contains no Eid, Ramadan or Islamic New Year
dates. Those follow the lunar calendar and are confirmed by local moon sighting
only weeks ahead. Guessing them would be worse than admitting the gap, so the
gap is surfaced in the UI and the lead fills it for the month being planned.

### The night-shift finding (important, and it shaped the design)

With `shiftsPerDay: 1` and a UTC day boundary, **every member's local start hour
is the same all month**: 05:30 in Kolkata, 04:00 in Dubai, 03:00 in Riyadh,
01:00 in Berlin, 19:00 in New York. Four of the five are therefore permanently
"night", and the US member never is.

The first version of the cost function charged `(nightsSoFar + 1) × weight` on
every night slot. Because night-ness is structural rather than occasional, that
penalty compounded and pushed work onto the one member it never applied to:
shifts came out 8 / 6 / 6 / 6 / 5 instead of an even 7 / 6 / 6 / 6 / 6.

Fix: the night term now scores only **nights already carried**, so it balances
night load between the people who can actually get a night shift, without
distorting the total. Measured after the fix: 7 / 6 / 6 / 6 / 6, spread = 1,
which is optimal for 31 days across 5 people.

Consequence worth stating in ASSUMPTIONS.md: with a single 24-hour block the
quiet-hours goal can only be **balanced, not avoided**. Genuinely avoiding 3 am
pages needs either a different reference timezone or follow-the-sun split
shifts — the latter goes under "Not done" with a plan.

### Why fairness is a score, not a rule

A rule would make slots unfillable in a small team. A score degrades gracefully
and produces a number (`spreadScore`) the UI can show as "how fair is this rota".

---

## 7. Commands

```bash
bun install          # from rota/
bun test             # engine tests
bun run typecheck
bun run dev:api
bun run dev:web
bun run dev:mobile
bun run db:push
bun run db:seed
```

---

## 8. Open risks

| Risk                                                                                | Mitigation                                                 |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Expo + monorepo type sharing (Metro does not resolve workspace packages by default) | configure Metro early in Phase 7; budget extra time        |
| Bun on Render needs a Dockerfile                                                    | verify in Phase 3.5, not Phase 8                           |
| Render free tier sleeps and cold-starts                                             | document in ASSUMPTIONS.md as the brief asks               |
| Mobile auth token handoff                                                           | fallback: email + password with a signed session           |
| Nager.Date missing a Gulf country                                                   | detect empty response, fall back, flag in UI, log decision |
| Running out of budget before mobile                                                 | mobile is last and smallest; cut to "Not done" with a plan |
