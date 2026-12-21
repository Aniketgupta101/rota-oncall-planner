# 0001 — One primary per day block, boundary in a reference timezone

Status: Accepted · 2026-12-21

## Context

The brief says "choose a month and the coverage the team needs" without
defining a shift. A shift could be a 24-hour day, a day/night split, business
hours versus off-hours, or follow-the-sun handovers.

## Decision

A slot is one block of a day, with `shiftsPerDay` configurable from 1 to 4, and
the day boundary taken in a configurable reference timezone (default UTC). One
person is primary on call per slot.

Day boundaries use the real elapsed time in the reference zone, so a DST day is
split across 23 or 25 hours rather than an assumed 24, and block edges are
rounded to whole seconds.

## Consequences

- Simple to explain to a lead and simple to audit, which is what the brief
  rewards.
- Secondary on call and follow-the-sun handovers are not supported. Both are
  listed under "Not done" with a plan.
- The reference timezone choice has a real effect: at a UTC boundary the
  handover lands in the small hours for Asian members. See
  [0004](0004-night-load-scoring.md).
