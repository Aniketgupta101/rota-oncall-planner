# 0005 — A spread is measured only across members who can take that shift

Status: Accepted · 2026-12-21

## Context

Fairness is reported as a spread — the gap between the busiest and least busy
member — on total shifts, weekend shifts and night shifts, combined into one
`spreadScore` the lead can watch.

The first version computed each spread across the whole team. On the seeded
team it reported `spreadScore 13`, driven almost entirely by a night spread of
6, because the New York member had 0 night shifts and everyone else had 6.

That number cannot be improved by any rota, because at a UTC day boundary the
New York member can never be given a night slot at all (see
[0004](0004-night-load-scoring.md)). A fairness indicator that stays red no
matter what the lead does teaches the lead to ignore it.

## Decision

Each spread is computed only across members who could receive that kind of
shift in this month — that is, members for whom at least one slot in the month
is a weekend, or is a night, in their own timezone.

Total-shift spread is still measured across everyone, because every active
member can take any slot.

## Consequences

- `spreadScore` for the seeded team fell from **13 to 4**, and now moves when
  the rota actually gets fairer or less fair.
- A night spread of 0 across the four night-capable members is reported as
  fair, which it is — they each carry 6.
- The per-member table still shows the raw counts, including the New York
  member's 0 nights, so nothing is hidden. Only the _spread_ is scoped.
- Cost: the report needs the precomputed facts table to know who is capable of
  what, so `buildFairnessReport` takes it as an argument rather than deriving
  it. That is a deliberate signature, not an accident.
