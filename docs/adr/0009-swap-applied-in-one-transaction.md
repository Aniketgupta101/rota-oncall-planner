# 0009 — An accepted swap is re-checked and applied in one transaction

Status: Accepted · 2026-12-22

## Context

A swap has two moments: an engineer asks, and another engineer answers. The
brief requires that the swap take effect **only** when the second one accepts,
which means those moments are necessarily far apart — minutes, or days.

Plenty can change in between. The lead can regenerate the month, which deletes
and rebuilds every shift row. Another swap can be accepted and move one of the
same shifts. Either shift can start. The member can be deactivated.

So the preview shown to the requester is a statement about a rota that may no
longer exist by the time anyone acts on it. Writing the swap by trusting that
preview — applying the stored `previewImpact` — would be the obvious
implementation and would silently commit a rota that breaks a hard rule.

Storing the preview and comparing it for equality is not enough either: it
answers "has anything changed?" when the question is "is this still allowed?".

## Decision

`applySwap` does everything inside one `db.transaction`:

1. Re-read the swap request and check its status is still `requested`, that the
   person accepting really is the target, and that it has not expired. An
   expired request is marked `expired` in the same transaction rather than
   merely refused, so it does not keep being offered.
2. Re-read both shift rows. If either is gone — the usual cause is a
   regeneration — the acceptance is refused.
3. Re-run the engine's `previewSwap` against the rota **as it is now**, and
   refuse if the result is no longer allowed.
4. Write both assignments, and recompute each shift's `isWeekendForAssignee`,
   `isNightForAssignee` and `isHolidayForAssignee` for its **new** owner.

Step 4 matters as much as the others and is easy to miss. Those flags are
properties of a shift _and the person holding it_, not of the shift alone. A
slot that is a quiet Tuesday afternoon for the engineer in New York is 03:00 on
a public holiday for the engineer in Kolkata. Moving the shift without
recomputing them would leave the rota displaying the previous owner's calendar.

One open request per shift is enforced by two partial unique indexes
(`status = 'requested'`) rather than by a read-then-check, because a check
cannot stop two concurrent requests from both passing it.

## Consequences

- A request can be refused at acceptance time even though its preview said it
  was fine. That is the correct outcome, and the message says what happened.
- `expiresAt` is recorded as `min(now + 7 days, start of either shift)`, so a
  request cannot outlive the shift it concerns. Nothing sweeps expired rows yet;
  they are closed lazily when someone tries to accept one. Listed under
  "Not done".
- The transaction holds both shift rows and the request row. The volume here is
  a handful of rows per month, so the contention cost is irrelevant.

## How it is verified

`apps/api/test/swaps.test.ts` creates an open request, regenerates the month
under it, and asserts the acceptance is refused. Separate tests assert that
only the target can accept, that the requester cannot accept their own request,
that a second open request on the same shift is refused by the index, that
declining and cancelling move nothing, and that an accepted swap changes
**exactly** the two shifts named and no others.

Confirmed live against a running server as well: the duplicate came back
`One of these shifts already has a swap request waiting.`, the wrong person
came back `Only the engineer who was asked can accept this swap.`, and the
accepted swap exchanged exactly two shifts with coverage unchanged.
