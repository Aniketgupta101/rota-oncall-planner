# Handoff

Read this first if you are picking this project up from another agent, another
IDE, or after a context limit. Keep it accurate — update it whenever you stop.

**Status as of 2026-12-21:** Phases 1–5 done. Engine, API, database, auth and
the web app all work end to end against a running server.
**Remaining: swaps (phase 6), mobile (phase 7), deployment (phase 8).**

**Repository:** https://github.com/Aniketgupta101/rota-oncall-planner (private;
must be made public before submission).

**Next concrete action:** the swap flow. Add `previewSwap`, `requestSwap` and
`respondToSwap` to `apps/api/src/modules/rota/`. The engine's `previewSwap` and
the `swap_request` table already exist. `respondToSwap` must re-run the preview
against the current rota inside the same transaction that applies it.

---

## 1. Read these, in this order

1. [`progress.md`](progress.md) — phase state, every decision, what the tests
   found. **Source of truth.** If this file and progress.md disagree, that one wins.
2. [`architecture.md`](architecture.md) — how the pieces fit and the rules
   keeping them apart.
3. [`adr/`](adr/README.md) — the reasoning behind anything that looks odd.
   Read 0003, 0004 and 0007 before touching the engine.
4. `../../rota-docs/01-engineering-rules.md` — the coding rules, then the single
   phase file you are starting. Do not load the whole folder.

## 2. What is true and verified

- Bun 1.5.0. `bun install` works from the repo root.
- **Engine complete**: slots, hard rules, weighted scoring, greedy assignment
  with a reason per shift, fairness report, swap impact preview.
- **API complete**: Better Auth email/password, role read from the database on
  every request, member CRUD, persisted generation, holiday resolution.
- **Web app works**: dashboard, rota with dual timezones and the "why this
  person" panel, team management, holiday coverage.
- **97 tests pass**, including 12 invariants over 400 randomised teams and
  months, and HTTP tests that drive the real Hono app against a real database.
- Verified by hand against running servers: sign-up links to the seeded member,
  generation returns 31 shifts with spread 3.5 and no uncovered slots.
- Typecheck clean in both packages under `strict` + `noUncheckedIndexedAccess`.

Reproduce: `bun install && bun test && bun run typecheck`.

## 3. What is NOT done

- **Swaps.** The engine computes impact and the `swap_request` table exists with
  partial unique indexes preventing two open requests on one shift. The three
  procedures and the UI are missing.
- **Mobile app.** Nothing started. `rota.myUpcomingShifts` already returns what
  its main screen needs.
- **Deployment.** `apps/api/Dockerfile`, `render.yaml` and
  `apps/web/vercel.json` are committed but nothing is deployed. Needs Render,
  Vercel and Neon accounts.
- **CI does not run.** `.github/workflows/ci.yml` is correct, but GitHub refused
  the job: "recent account payments have failed or your spending limit needs to
  be increased". Making the repository public should resolve it, since public
  repositories get free Actions minutes.
- `packages/shared` is still empty.

## 4. Traps — things that are easy to get wrong here

- **Rota logic lives only in the API.** If you find yourself computing a
  fairness number in a React component, stop.
- **The engine is pure.** No `fetch`, no `Date.now()`, no randomness in
  `packages/rota-engine`. Holidays and time are passed in. This is what makes
  it deterministic and testable.
- **Nager.Date does not cover India or most of the Gulf.** Do not "simplify"
  the holiday chain back to one API call — the fallback and per-country source
  reporting are a graded part of the answer. [ADR 0003](adr/0003-holiday-coverage-fallback.md).
- **Do not add guessed lunar holiday dates** to `fallback.data.ts`. The
  omission is deliberate and documented.
- **Do not make the night penalty a flat per-night charge.** It was, and it
  skewed shift counts to 8/6/6/6/5. [ADR 0004](adr/0004-night-load-scoring.md).
- **All timezone conversion belongs in `time/`.** Adding a `setZone` call inside
  the scheduling loop reintroduces the 12× slowdown. [ADR 0008](adr/0008-precomputed-time-facts.md).
- On Windows, `pkill` does not stop a `bun` dev server. Use
  `Get-Process bun` then `Stop-Process -Id <pid> -Force`.
- Run `bunx prettier --write .` before committing; CI checks formatting.

## 5. Resume checklist

```bash
cd rota
bun --version        # expect 1.5.0
bun install
bun test             # expect 77 pass, 0 fail
bun run typecheck
git log --oneline    # where the last session stopped
```

## 6. When you stop

1. Update [`progress.md`](progress.md): phase table, decisions, the date.
2. Update the **Status** and **Next concrete action** lines at the top of this file.
3. Commit with a real, specific message. Never squash.
4. Report what you ran and what it actually printed — not what you expect it to print.
