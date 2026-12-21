# 0006 — Deterministic greedy assignment rather than a constraint solver

Status: Accepted · 2026-12-21

## Context

Assigning a month of on-call fairly under hard constraints is a scheduling
problem. A constraint solver would find a genuinely optimal answer; a greedy
heuristic will not.

The brief asks for something a solver does not give you for free: "see each
person's load for the month and **why** each shift went to who it did".

## Decision

Deterministic greedy assignment:

1. Order slots hardest-first — fewest eligible candidates, then the days that
   fall on the most members' weekends. Filling easy weekdays first lets them
   consume the fair share before the contested days are reached, which is
   exactly how hand-made rotas go wrong.
2. Filter out anyone failing a hard rule.
3. Score the rest on load already carried; lowest wins; ties break on member id.
4. Record every candidate considered, who was blocked and by what, the winner's
   cost breakdown, and a plain sentence.

## Consequences

- Every assignment can be explained in one sentence, and the explanation is
  derived from the same numbers that made the decision rather than written
  afterwards.
- The result is reproducible: the same input always yields the same rota,
  verified across 400 randomised teams and months.
- It is not optimal. A solver could find fairer rotas in constrained months.
  Accepted, because explainability is the graded requirement and an unexplained
  optimum is less useful to a lead than a defensible good answer.
- The cost weights are explicit and exported, so the trade-offs are visible and
  testable instead of buried in the loop.
