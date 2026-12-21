# Architecture

How the pieces fit, and the rules that keep them apart.

## The one rule that shapes everything

> The rota logic lives in the API, not in the clients.

So the scheduling and fairness model is a **pure package** with no I/O, and
both clients are thin. If a React component ever computes a fairness number,
something has gone wrong.

```
                 ┌──────────────┐        ┌──────────────┐
                 │  apps/web    │        │ apps/mobile  │
                 │  Next.js     │        │ Expo RN      │
                 │  (lead)      │        │ (engineer)   │
                 └──────┬───────┘        └──────┬───────┘
                        │   same AppRouter type │
                        └───────────┬───────────┘
                                    │ tRPC over HTTP
                           ┌────────▼─────────┐
                           │     apps/api     │
                           │   Bun + Hono     │
                           │                  │
                           │  trpc/           │  context, procedures, router
                           │  modules/rota    │  input validation, orchestration
                           │  modules/holiday │  Nager + fallback + cache
                           └───┬──────────┬───┘
                               │          │
                ┌──────────────▼──┐   ┌───▼─────────────┐
                │ packages/       │   │ packages/db     │
                │ rota-engine     │   │ Drizzle + Neon  │
                │ PURE: no I/O,   │   └─────────────────┘
                │ no clock, no    │
                │ randomness      │           ┌──────────────┐
                └─────────────────┘           │ Nager.Date   │
                                              └──────────────┘
```

## Why the engine is pure

`packages/rota-engine` has no `fetch`, no `Date.now()`, no database and no
randomness. Holidays and the current time are passed in.

That buys three things the brief rewards directly:

- **Determinism.** The same input always produces the same rota, so a lead who
  regenerates does not get a different answer. Verified across 400 randomised
  teams and months.
- **Testability.** Edge cases — DST months, half-hour zones, Gulf weekends,
  teams too small to cover the month — are ordinary function calls.
- **Honesty about time.** The engine cannot accidentally read the wall clock
  and behave differently in CI than in production.

## Module map

### `packages/rota-engine`

| Folder        | Holds                                  | Rule                                     |
| ------------- | -------------------------------------- | ---------------------------------------- |
| `domain/`     | types and cost weights                 | vocabulary only, no logic                |
| `time/`       | zones, calendar, `FactsTable`          | **every** timezone conversion lives here |
| `scheduling/` | slots, constraints, scoring, generator | the assignment algorithm                 |
| `fairness/`   | per-member load and spread score       | reads facts, never recomputes them       |
| `swaps/`      | hypothetical swap impact               | reuses the fairness report               |

`time/` is the one that matters. Timezone bugs are the expensive kind here, so
there is exactly one place where a UTC instant becomes a local date, weekday or
hour, and one place that decides what "weekend" and "night" mean.

`FactsTable` precomputes those answers once per member and slot. See
[ADR 0008](adr/0008-precomputed-time-facts.md) — doing it on demand made a
randomised suite take 73 seconds instead of 6.

### `apps/api`

| Path                 | Holds                                                     |
| -------------------- | --------------------------------------------------------- |
| `config/env.ts`      | Zod-validated environment, fails fast at boot             |
| `trpc/context.ts`    | what a procedure knows about the caller                   |
| `trpc/procedures.ts` | `publicProcedure` / `authedProcedure` / `leadProcedure`   |
| `trpc/router.ts`     | composes the module routers                               |
| `modules/holidays/`  | `nager.client` → `fallback.data` → `holiday.service`      |
| `modules/rota/`      | input schemas and orchestration; no scheduling logic      |
| `server.ts`          | the Hono app, so tests can call it without binding a port |
| `index.ts`           | the process bootstrap, and nothing else                   |

Authorisation is a property of the procedure, not a check inside a handler. A
lead-only operation is declared with `leadProcedure`, so forgetting the check
is a compile-time shape rather than a runtime oversight.

## Data flow: generating a rota

1. The lead posts a month, coverage config and the team.
2. `modules/rota` validates everything with Zod. Nothing untrusted reaches the
   engine.
3. `modules/holidays` resolves holidays per country and reports the source for
   each ([ADR 0003](adr/0003-holiday-coverage-fallback.md)).
4. The engine builds slots, precomputes facts, orders slots hardest-first,
   filters by hard rules, scores, assigns, and records a reason per shift.
5. The API returns the rota, the fairness report and the holiday coverage
   notes. The client renders them and computes nothing.

## Testing strategy

| Layer  | Approach                                                            |
| ------ | ------------------------------------------------------------------- |
| Engine | Table-driven unit tests for named edge cases                        |
| Engine | **Invariant tests over 400 randomised teams and months**            |
| API    | Fetch mocked for the holiday chain; real HTTP through `app.request` |

The invariant suite is what actually found the bugs. It asserts properties that
must hold for _any_ input — every slot accounted for exactly once, nobody on
call twice a day, the consecutive cap never exceeded, the fairness report
agreeing with the assignments it describes — rather than checking one month's
expected output. It caught a stale-explanation bug and a performance problem
that the hand-written tests passed straight over.
