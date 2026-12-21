# 0007 — Cover a slot on someone's holiday rather than leave it open

Status: Accepted · 2026-12-21

## Context

A member's own public holiday is a hard rule: they are not assigned on it. In a
small team, or a month where holidays cluster, that can leave a slot with no
eligible candidate at all.

Leaving the slot open means **nobody is on call for that block**. For an
on-call rota that is a worse outcome than asking someone to cover on a holiday,
provided the lead can see it and act.

## Decision

Two passes.

1. The normal pass treats the member's own holiday as a hard block.
2. Any slot still unfilled is retried with **only** the holiday rule relaxed.
   Every other hard rule — active member, no double booking, consecutive-day
   cap — still applies.

Anything assigned on the second pass is flagged (`isHolidayForAssignee`) and
its reason says so explicitly: *"assigned on their public holiday (…) because
nobody else could cover this slot. Review this before the rota is published."*

Because the first pass only leaves a slot open when every member is blocked,
every candidate on the second pass is by definition someone whose sole blocker
was their holiday. The engine never picks a holiday assignment over an
available non-holiday one.

## Consequences

- Coverage gaps become rare and visible rather than silent.
- A slot that is still open after the second pass keeps the **retry's**
  explanation, not the first pass's. This matters: the first pass would say
  "blocked by a public holiday" when the real final blocker is the
  consecutive-day cap. An invariant test covers it, because the first
  implementation got it wrong.
- `holidayShifts` is a real column in the fairness report rather than always
  zero, so repeatedly sacrificing the same person's holidays is visible.
