# Handoff

Read this first if you are picking this project up from another agent, another
IDE, or after a context limit. Keep it accurate — update it whenever you stop.

**Status as of 2026-12-23:** Phases 1–8 done. Engine, API, database, auth, the
web app, the swap flow and the mobile app all work end to end, and the API
(Railway), Web (Vercel), and Postgres database (Neon) are live and verified.
**Remaining: EAS Android APK / Expo link (`eas login` + `eas build`), making the
repo public, and the 15-minute recording.**

**Repository:** https://github.com/Aniketgupta101/rota-oncall-planner (private;
must be made public before submission).

**Next concrete action:** the mobile app (phase 7). Four screens: sign-in, my
upcoming shifts in local time, the team rota, and the swap flow.
`rota.myUpcomingShifts` and the whole `swaps` router already return exactly what
those screens need, so this is Expo Router, the Better Auth Expo plugin with
SecureStore, and Metro configuration for workspace packages — no new API work.

Deployment (phase 8) is config-complete and blocked only on the user's Render,
Vercel and Neon accounts.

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
- **Mobile app works**: Expo Router, bearer-token sign-in kept in the device
  keystore, my upcoming shifts, the team rota in both timezones, and answering
  or cancelling a swap. Verified by bundling for Android through Metro and by
  driving all four screens against the running API.
- **Swap flow complete**: preview, request, accept, decline, cancel. An
  acceptance is re-checked and applied inside one transaction, and two partial
  unique indexes stop a second open request on the same shift.
- **115 tests pass**, including 12 invariants over 400 randomised teams and
  months, and HTTP tests that drive the real Hono app against a real database.
  The suite was run 15 consecutive times with no failures after a genuine flake
  was tracked down (see progress.md).
- Verified by hand against running servers: sign-up links to the seeded member
  and reports `role: lead`; generating March 2027 returns 31 shifts, 0
  uncovered, spread 5, weekend load 1 each; a swap previews, is refused as a
  duplicate, is refused for the wrong person, and on acceptance exchanges
  exactly two shifts with their flags recomputed for the new owners.
- Typecheck clean in both packages under `strict` + `noUncheckedIndexedAccess`.

Reproduce: `bun install && bun test && bun run typecheck`.

## 3. What is NOT done

- **The 15-minute recording.** Cannot be produced from here — it needs a screen
  capture and a voice on the machine running the code. The shot plan, narration
  beats, commands and demo accounts are in
  [`recording-plan.md`](recording-plan.md); the take itself is the user's to
  make.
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
