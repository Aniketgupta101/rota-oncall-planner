# Rota — build tracking sheet

Living record of what is built, what was decided and why, and what comes next.
Update this file at the end of every working step, before committing.

Last updated: 2026-12-21
Current phase: **Phase 2 complete. Next: Phase 1 finish — Hono + tRPC API skeleton.**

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
| Part | Requirement |
| --- | --- |
| Repo | one public monorepo, normal (non-squashed) commit history |
| API | Bun + Hono + tRPC |
| Web | Next.js |
| Mobile | React Native (Expo) |
| Shared | web and mobile consume the same tRPC router types |
| Hosting | API and web public, free tier, web calls the deployed API |

### Deadline reality
Brief received 3+ days before 2026-12-21, so the deadline is roughly **24–26 Dec 2026**.
Budget is ~8 focused hours. Scope is compressed: engine and web get the full
budget, mobile gets exactly the four screens the brief lists, everything else
goes to ASSUMPTIONS.md under "Not done" with a plan.

---

## 2. Phase status

| # | Phase | Status | Notes |
| --- | --- | --- | --- |
| 0 | Prep: Bun, versions, repo skeleton | **done** | Bun 1.5.0 installed via npm -g |
| 1 | Monorepo + API skeleton | **in progress** | workspace, tsconfig, bun.lock done; Hono/tRPC **next** |
| 2 | Rota engine (`packages/rota-engine`) | **done** | 40 tests pass, typecheck clean |
| 3 | Persistence, members, seed | not started | Drizzle + Neon Postgres |
| 3.5 | Deploy thin slice early | not started | catch hosting problems before hour 8 |
| 4 | Auth and roles | not started | Better Auth inside the Hono API |
| 5 | Web app | not started | design tokens first |
| 6 | Swaps | not started | preview + accept, atomic apply |
| 7 | Mobile app | not started | four screens only |
| 8 | Deploy finalise | not started | smoke test on prod |
| 9 | README, ASSUMPTIONS, submission | not started | |

---

## 3. Decisions log

Every row here must end up in `ASSUMPTIONS.md` with its one-line why.

| # | Decision | Why | Phase |
| --- | --- | --- | --- |
| D1 | Repo lives in `rota/`, source PDFs/PRD stay in the parent folder | keeps the assignment brief out of the public repo | 0 |
| D2 | Bun installed with `npm install -g bun` (v1.5.0) | Windows host already had Node; avoids the PowerShell installer | 0 |
| D3 | Auth: **Better Auth**, self-hosted inside the Hono API | no fourth vendor, no external free tier that can lapse inside the 14-day window; has a Drizzle adapter and an Expo plugin with SecureStore | 4 |
| D4 | Database: **Neon Postgres** + Drizzle | data must survive API restart; Render's disk is ephemeral on the free tier, so a local SQLite file is unsafe | 3 |
| D5 | Hosting: **web → Vercel, API → Render, DB → Neon** | all free tiers, user's explicit choice; cold starts documented | 3.5 |
| D6 | Shift model: one primary per day block, day boundary in a configurable reference timezone (default UTC) | simple and easy to explain; follow-the-sun goes under "Not done" | 2 |
| D7 | Weekend is decided per country, not globally. SA/QA/KW/BH/OM/YE/IL = Fri–Sat, **AE = Sat–Sun** (changed Jan 2022), everyone else Sat–Sun | "the same people get weekends" is only fair if weekend means the member's own weekend | 2 |
| D8 | Night shift = starts 00:00–05:59 in the **member's own** zone; scored as a penalty, not a hard block | directly answers the "paged at 3 am" complaint without making slots unfillable | 2 |
| D9 | Holidays are keyed by the member's **local** calendar date, not the UTC date | a shift at 23:00 UTC can be the next day in Asia/Kolkata | 2 |
| D10 | Slots are built from real day boundaries in the reference zone, splitting actual elapsed ms | a DST day is 23 or 25 hours, not 24 | 2 |
| D11 | Cost weights are explicit and exported (`defaultWeights`) | makes the "why this person" explanation auditable and testable | 2 |
| D12 | The night term scores **nights already carried**, not a flat penalty per night slot | see "The night-shift finding" below — a flat penalty skewed total shifts badly | 2 |
| D13 | Unfillable slots are left **open with a reason**, never force-filled | the brief asks us to be honest about coverage; a silent rule break destroys trust | 2 |
| D14 | Fairness is a weighted **spread score** (max − min on shifts, weekends, nights) | one number the UI can show as "how fair is this rota"; degrades gracefully where a rule would not | 2 |
| D15 | Swap preview recomputes fairness on a **copy** and returns before/after | the API must own this; clients only display it | 2 |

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
| File | Purpose | Status |
| --- | --- | --- |
| `src/types.ts` | Member, Slot, Assignment, Reason, FairnessReport, weights | done |
| `src/time.ts` | local date/hour, per-country weekend, night check, holiday index | done |
| `src/slots.ts` | month slot builder, DST-safe | done |
| `src/constraints.ts` | hard rules: holiday, double-booking, consecutive cap | done |
| `src/scoring.ts` | weighted cost + breakdown | done |
| `src/assign.ts` | hardest-slot-first greedy, stable tie-break, reasons | done |
| `src/fairness.ts` | per-member load, spread score | done |
| `src/swap.ts` | hypothetical swap impact, before/after | done |
| `src/index.ts` | public surface | done |
| `test/*.test.ts` | 40 tests: time, slots/DST, assignment, swaps | done |

Verified on 2026-12-21: `bun test` → **40 pass, 0 fail**; `bunx tsc --noEmit` → clean.

---

## 5. Pinned dependency versions

Checked against npm on 2026-12-21, not from memory:

| Package | Version |
| --- | --- |
| bun | 1.5.0 |
| hono | 5.0.4 |
| @trpc/server, @trpc/client, @trpc/tanstack-react-query | 11.37.2 |
| better-auth | 1.7.31 |
| drizzle-orm / drizzle-kit | 0.45.4 / 0.31.11 |
| @neondatabase/serverless | 1.2.2 |
| luxon | 3.7.2 |
| zod | 4.6.7 |
| next | 16.5.3 |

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

| Risk | Mitigation |
| --- | --- |
| Expo + monorepo type sharing (Metro does not resolve workspace packages by default) | configure Metro early in Phase 7; budget extra time |
| Bun on Render needs a Dockerfile | verify in Phase 3.5, not Phase 8 |
| Render free tier sleeps and cold-starts | document in ASSUMPTIONS.md as the brief asks |
| Mobile auth token handoff | fallback: email + password with a signed session |
| Nager.Date missing a Gulf country | detect empty response, fall back, flag in UI, log decision |
| Running out of budget before mobile | mobile is last and smallest; cut to "Not done" with a plan |
