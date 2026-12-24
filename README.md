# Rota

Generates a fair, explainable on-call rota for a support team spread across
timezones, respecting each member's local weekend and local public holidays.

A lead manages the team and generates the month on the web. Engineers see their
own shifts in their own local time, and request swaps that only take effect
when the other engineer accepts.

---

## Status

| Part                    | State                                                                           |
| ----------------------- | ------------------------------------------------------------------------------- |
| Rota engine             | Working — verified across 400 randomised teams and months                       |
| API (Bun + Hono + tRPC) | Working — generate, swaps, members, holiday coverage                            |
| Persistence             | Working — Drizzle; PGlite locally, Neon in production, same migrations          |
| Auth                    | Working — Better Auth email/password; role read from the database every request |
| First run               | Working — the first person to sign up starts the team and becomes its lead      |
| Web app                 | Working — 7 routes; rota, team, holidays, swaps                                 |
| Mobile app              | Working, Expo Router: sign in, my shifts, team rota, swaps                      |
| Deployment              | Live — Web on Vercel, API on Railway, DB on Neon (`eas.json` ready for APK)     |

**Live:** web <https://rota-oncall-web.vercel.app> · API
<https://rota-api-production-a36e3d07.up.railway.app/health>. Sign in as
`lead@rota.demo` (lead), `priya@rota.demo` or `omar@rota.demo` (engineers),
password `RotaDemo!2026`. December 2026, January 2027 and February 2027 are
generated, and January holds one accepted swap between Priya and Omar. Signing
up with any other seeded address (for example `lena@rota.demo`) creates that
engineer's account and links it to their shifts.

129 tests pass, including 12 invariants over 400 randomised teams and months and
HTTP tests that drive the real server against a real database. The suite was run
15 consecutive times with no failures.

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
bun run dev:mobile              # Expo, then press a, i, or w
```

The mobile app points itself at the machine serving the Expo bundler, so a
phone on the same network needs no configuration. Set `EXPO_PUBLIC_API_URL` in
`apps/mobile/.env` to override it.

Open http://localhost:3000, create an account with **lead@rota.demo** and a
password of at least 10 characters, and the account links itself to the seeded
lead. Then pick a month and generate.

No database server is needed locally: PGlite runs Postgres in-process and keeps
its data in `.data/` at the repo root, so a restart keeps everything.

Check it is alive:

```bash
curl http://localhost:3001/health
```

Generating a rota needs a lead session, because the team comes from the
database rather than the request body — the brief requires the rota logic to
live in the API, so a client cannot hand it a team. The quickest way to see it
is the web app, but it works from the command line too:

```bash
# Sign up as the seeded lead and keep the session cookie.
COOKIE=$(curl -s -D - -o /dev/null -X POST http://localhost:3001/api/auth/sign-up/email \
  -H 'content-type: application/json' \
  -d '{"name":"Maya Fernandes","email":"lead@rota.demo","password":"RotaDemo!2026"}' \
  | grep -i '^set-cookie' | head -1 | sed 's/^[Ss]et-[Cc]ookie: //' | cut -d';' -f1 | tr -d '\r')

curl -s -X POST http://localhost:3001/trpc/rota.generate \
  -H 'content-type: application/json' -H "cookie: $COOKIE" \
  -d '{"year":2027,"month":3,"referenceTimezone":"UTC","shiftsPerDay":1,"maxConsecutiveDays":2}'

# Then read the stored month back.
curl -s -G http://localhost:3001/trpc/rota.month -H "cookie: $COOKIE" \
  --data-urlencode 'input={"year":2027,"month":3}'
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
  web/          Next.js, for the lead and engineers.
  mobile/       Expo React Native, for engineers.
packages/
  rota-engine/  The scheduling and fairness model. Pure: no I/O, no clock.
  db/           Drizzle schema, migrations and seed.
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

## Swaps

An engineer offers one of their shifts in exchange for another. Before anyone
is asked, the API runs the engine over a copy of the month and reports what the
swap would do to fairness and whether it breaks a hard rule — the clients only
display that, they never compute it.

Nothing moves until the other engineer accepts. On acceptance the request, its
status, its expiry and both shifts are re-read **inside the transaction that
applies the swap**, and the engine re-runs against the rota as it is now: a
month can be regenerated between asking and answering, and a stale preview must
never be committed. Each shift's weekend, night and holiday flags are
recomputed for its new owner, because those depend on whose local calendar the
shift lands in.

Two partial unique indexes (`status = 'requested'`) let the database, not a
check in application code, guarantee one open request per shift.

A swap is proposed on the web, where the lead and the engineer can see the
fairness preview beside the month. The mobile app is where an engineer answers
one, which is what the brief asks of it.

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
- [docs/progress.md](docs/progress.md) — phase state, decisions, what the tests found
- [docs/handoff.md](docs/handoff.md) — how to pick this up cold
- [docs/recording-plan.md](docs/recording-plan.md) — shot plan for the 15-minute recording
