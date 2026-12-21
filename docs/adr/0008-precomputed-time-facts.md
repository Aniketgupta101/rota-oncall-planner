# 0008 — Precompute timezone facts once per member and slot

Status: Accepted · 2026-12-21

## Context

The generator asks the same questions repeatedly: what is this member's local
date for this slot, is it their weekend, is it their night, is it their public
holiday. The first implementation answered each on demand with Luxon.

That meant the slot-ordering pass and the assignment pass each re-derived the
same conversions, roughly five Luxon zone conversions per member/slot pair, per
pass. Zone conversion is by far the most expensive thing the engine does.

It was not visible on the hand-written tests. It became obvious under a
randomised suite: **400 generated teams and months took 72.9 seconds**, and
eight of eleven invariants blew their timeout.

## Decision

Build a `FactsTable` once at the start of generation: for each member and each
slot, one conversion producing local start, local date, weekend, night and
holiday name. Constraints, scoring, the generator and the fairness report all
read from it.

## Consequences

- The same 400 cases now run in **6.2 seconds**, about a 12× improvement, with
  no change to any result.
- Every timezone rule lives in `packages/rota-engine/src/time/`. There is one
  place to look when a date behaves oddly, and one place to fix it.
- `buildFairnessReport` and `previewSwap` take the table as an argument. This
  makes the cost visible at the call site rather than hidden inside a loop.
- One-off predicates (`isWeekendFor`, `isNightFor`, `holidayFor`) still exist
  in `time/calendar.ts` for callers that need a single answer, and they share
  the same underlying definitions in `time/zones.ts`, so the bulk path and the
  one-off path can never disagree.
