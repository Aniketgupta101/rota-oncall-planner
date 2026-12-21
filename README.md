# Rota

Generates a fair, explainable on-call rota for a support team spread across
timezones, respecting each member's local weekend and local public holidays.

A lead manages the team and generates the month on the web. Engineers see their
own shifts in their own local time on mobile, and request swaps that only take
effect when the other engineer accepts.

---

## Status

| Part                    | State                                                                  |
| ----------------------- | ---------------------------------------------------------------------- |
| Rota engine             | Working, 77 tests, verified across 400 randomised months               |
| API (Bun + Hono + tRPC) | Working: generate, swap preview, holiday coverage                      |
| Persistence             | **Not built yet**                                                      |
| Auth                    | **Not built yet** — procedure guards exist, context is unauthenticated |
| Web app                 | **Not built yet**                                                      |
| Mobile app              | **Not built yet**                                                      |
| Deployment              | **Not built yet**                                                      |

See [docs/progress.md](docs/progress.md) for the detailed phase state.

## Requirements

- [Bun](https://bun.sh) 1.5 or newer — `npm install -g bun`
- Node 20+ (for the web and mobile tooling)

## Quick start

```bash
git clone <repo-url>
cd rota
bun install

cp .env.example apps/api/.env   # defaults work for local development

bun run db:seed                 # creates the demo team
bun run dev:api                 # http://localhost:3001
bun run dev:web                 # http://localhost:3000
```

Open http://localhost:3000, create an account with **lead@rota.demo** and a
password of at least 10 characters, and the account links itself to the seeded
lead. Then pick a month and generate.

No database server is needed locally: PGlite runs Postgres in-process and keeps
its data in `packages/db/.data`, so a restart keeps everything.

Check it is alive:

```bash
curl http://localhost:3001/health
```

Generate a rota for a five-person team across four regions:

```bash
curl -X POST http://localhost:3001/trpc/rota.generate \
  -H 'content-type: application/json' \
  -d '{
    "config": { "year": 2026, "month": 3, "referenceTimezone": "UTC",
                "shiftsPerDay": 1, "maxConsecutiveDays": 2 },
    "members": [
      { "id": "m1", "name": "Priya Nair",       "countryCode": "IN", "timezone": "Asia/Kolkata",     "active": true },
      { "id": "m2", "name": "Omar Haddad",      "countryCode": "AE", "timezone": "Asia/Dubai",       "active": true },
      { "id": "m3", "name": "Yusuf Al-Qahtani", "countryCode": "SA", "timezone": "Asia/Riyadh",      "active": true },
      { "id": "m4", "name": "Lena Fischer",     "countryCode": "DE", "timezone": "Europe/Berlin",    "active": true },
      { "id": "m5", "name": "Dana Whitfield",   "countryCode": "US", "timezone": "America/New_York", "active": true }
    ]
  }'
```

The response carries the month's assignments, a reason for every shift, a
per-person load table, and a note for each country saying where its holiday
data came from.

## Commands

| Command                   | Does                             |
| ------------------------- | -------------------------------- |
| `bun test`                | Every test in the workspace      |
| `bun run typecheck`       | Typecheck the engine and the API |
| `bun run dev:api`         | API with hot reload              |
| `bunx prettier --write .` | Format                           |

## Layout

```
apps/
  api/          Bun + Hono + tRPC. Owns all orchestration and I/O.
  web/          Next.js, for the lead.            (not built yet)
  mobile/       Expo React Native, for engineers. (not built yet)
packages/
  rota-engine/  The scheduling and fairness model. Pure: no I/O, no clock.
  db/           Drizzle schema and seed.          (not built yet)
  shared/       Schemas and helpers shared by the clients.
docs/           Architecture, decision records, build state.
```

## How it decides

Deterministic greedy assignment. Hardest slots are filled first, candidates
failing a hard rule are removed, and the cheapest of the rest wins, where cost
measures how much of what this slot demands that person has already carried.

**Hard rules** (never traded away): active member · not already on call that
day · not on their own local public holiday · within the consecutive-day cap.

**Soft goals** (the cost function): total shifts · weekend shifts · holiday
shifts · night shifts · rest since the last shift.

Every shift records which candidates were considered, who was blocked and by
what, the winning cost breakdown, and a sentence a lead can read.

Two details worth knowing, both of which came from measurement rather than
design:

- A slot nobody can cover is retried with the holiday rule relaxed, then
  flagged — an uncovered on-call hour is worse than a visible holiday shift.
  ([ADR 0007](docs/adr/0007-holiday-fallback-pass.md))
- Night load is scored as nights already carried, not a penalty per night
  shift, because at a fixed day boundary a member's local start hour never
  changes and a flat penalty just punishes their timezone.
  ([ADR 0004](docs/adr/0004-night-load-scoring.md))

## Holidays

Nager.Date **does not cover India, the UAE, Saudi Arabia, Qatar, Kuwait or
Oman** — the regions this product is explicitly for. So holidays resolve
through a chain, and every country reports which link answered:
`nager` → `builtin` → `manual` → `none`.

Lunar holidays such as Eid are deliberately **not** guessed. The gap is shown
to the lead instead. [ADR 0003](docs/adr/0003-holiday-coverage-fallback.md)
explains why that is the safer answer.

## Documentation

- [docs/architecture.md](docs/architecture.md) — how it fits together
- [docs/adr/](docs/adr/README.md) — decisions, with the measurements behind them
- [ASSUMPTIONS.md](ASSUMPTIONS.md) — every open question and how it was closed
