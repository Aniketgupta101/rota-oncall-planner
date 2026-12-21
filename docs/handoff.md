# Handoff

Read this first if you are picking this project up from another agent, another
IDE, or after a context limit. It tells you where things stand, what to read,
and what to do next. Keep it accurate — update it whenever you stop working.

**Status as of 2026-12-21:** Phases 1 and 2 are **complete and verified**. The
rota engine and the Bun + Hono + tRPC API both work; a real `rota.generate`
call against a running server returns a full month with holiday fallback.
**Next concrete action:** Phase 3 — persistence. Add Drizzle + Neon Postgres in
`packages/db`, wire the `HolidayStore` interface that already exists in
`apps/api/src/holidays/index.ts`, then the member and month procedures and the
seed script. See `../rota-docs/04-phase-3-persistence.md`.

---

## 1. Read these, in this order

1. `docs/PROGRESS.md` — the tracking sheet. Phase status, every decision and its
   reason, the repo map, pinned versions, the algorithm approach, open risks.
   **This is the source of truth.** If this handoff and PROGRESS disagree, PROGRESS wins.
2. `../rota-docs/01-engineering-rules.md` — the coding rules this project follows.
   Non-optional: no guessing at APIs, no `any`, no dead code, no filler comments.
3. `../rota-docs/` — the phase file for the phase you are about to start, and only that one.
4. `../Original Assignment Brief.pdf` — the actual requirements, if you need to
   settle a question the other docs do not answer.

Do **not** load the whole `rota-docs` folder at once. One phase file at a time.

---

## 2. What is already true

- Bun 1.5.0 is installed and on PATH. `bun install` works from `rota/`.
- Git repo initialised on branch `main`. No remote yet.
- Workspace is configured: `apps/*` and `packages/*`.
- `tsconfig.base.json` is strict, including `noUncheckedIndexedAccess`. Expect to
  handle `T | undefined` on array indexing; that is deliberate, do not loosen it.
- **The rota engine is finished.** `packages/rota-engine` holds the whole
  scheduling and fairness model: slot building, hard constraints, weighted
  scoring, greedy assignment with a `Reason` per shift, the fairness report and
  the swap impact preview. Verified 2026-12-21: `bun test` → 40 pass / 0 fail,
  `bunx tsc --noEmit` → clean. Read `docs/PROGRESS.md` section 6, especially
  "The night-shift finding", before changing the cost function.
- Dependency versions in PROGRESS section 5 were checked against npm on
  2026-12-21. Re-check before adding anything new; do not install from memory.

## 3. What is NOT true yet

- **No database.** Nothing persists. `rota.generate` takes members in the request
  body and returns a rota without storing it. `HolidayStore` in
  `apps/api/src/holidays/index.ts` is the interface the DB cache must implement.
- **No auth.** `apps/api/src/trpc.ts` already defines `authedProcedure` and
  `leadProcedure`, but `createContext` returns `{ user: null }`, so every
  procedure is currently `publicProcedure`. Phase 4 fills the context in and
  switches the rota procedures over.
- No web app, no mobile app, no deployment, no git remote.
- `packages/shared` is scaffolded but empty.

---

## 4. Ground rules that are easy to get wrong

- **Rota logic lives only in the API.** Fairness, reasons and swap impact are
  computed in `packages/rota-engine` and exposed through tRPC. If you find
  yourself computing a fairness number in a React component, stop.
- **The engine is pure.** No I/O, no `fetch`, no `Date.now()`, no randomness
  inside `packages/rota-engine`. Holidays and the current time are passed in.
  This is what makes it testable and deterministic.
- **Determinism is a requirement**, not a nicety: same input must always produce
  the same rota. Tie-break on member id.
- **Store UTC, convert at the edge.** Members carry IANA zone names
  (`Asia/Kolkata`), never offsets, so DST stays correct.
- **Weekend and holiday are decided by the member's local date**, not the team's.
- **Never commit secrets.** `.env.example` only, with empty or fake values.
- **Never squash the history.** The brief asks for normal commits; commit after
  each small working step using `../rota-docs/12-commit-guide.md`.
- **Do not claim something works without running it.** Run `bun test` /
  `bunx tsc --noEmit` and report the real output.
- **Nager.Date does not cover India or most of the Gulf.** Do not "simplify" the
  holiday service back to a single Nager call — the fallback and the per-country
  source reporting are a graded part of the answer. See `docs/PROGRESS.md`,
  "The holiday coverage finding".
- **Do not add guessed lunar holiday dates** to `apps/api/src/holidays/fallback.ts`.
  The omission is deliberate and documented.
- On Windows, `pkill` does not reliably stop a `bun` dev server. If the port is
  taken, find the PID with `Get-Process bun` and `Stop-Process -Id <pid> -Force`.

---

## 5. Resume checklist

```bash
cd rota
bun --version        # expect 1.5.0
bun install
bun test             # engine tests, once they exist
bun run typecheck
git log --oneline    # see where the last agent stopped
```

Then open `docs/PROGRESS.md` section 2 for the phase table, pick the first row
that is not done, and read its phase file in `../rota-docs/`.

---

## 6. When you stop

Before you hand back, do all four:

1. Update `docs/PROGRESS.md`: phase table, decisions log, engine file table, the
   "Last updated" date.
2. Update this file's **Status** and **Next concrete action** lines at the top.
3. Commit the work with a real, specific message.
4. Report honestly what was run and what the result was, and what is still broken.
