# 0004 — Night cost scores nights carried, not a per-night penalty

Status: Accepted · 2026-12-21

## Context

The brief names a specific complaint: "someone gets paged at 3 am local time".
The obvious implementation is to charge a penalty whenever a slot starts in a
member's night hours, so the scheduler avoids those assignments.

That turns out to be wrong here, and the reason is worth recording.

With one 24-hour block per day and a UTC day boundary, **every member's local
start hour is identical for the whole month**:

| Member           | Zone             | Local start of every slot |
| ---------------- | ---------------- | ------------------------- |
| Priya Nair       | Asia/Kolkata     | 05:30                     |
| Omar Haddad      | Asia/Dubai       | 04:00                     |
| Yusuf Al-Qahtani | Asia/Riyadh      | 03:00                     |
| Lena Fischer     | Europe/Berlin    | 01:00                     |
| Dana Whitfield   | America/New_York | 19:00                     |

Night-ness is therefore **structural, not occasional**. Four of the five are
permanently night; one never is.

A flat penalty per night slot compounds against the four and never applies to
the fifth. Measured on the seeded team for March 2026, shifts came out:

```
Dana Whitfield   8      <- the only member who is never "night"
Omar Haddad      6
Priya Nair       6
Yusuf Al-Qahtani 6
Lena Fischer     5
```

The scheduler was quietly punishing people for their timezone, which is the
opposite of what the feature is for.

## Decision

The night term scores **nights the member has already carried**, not a fresh
charge for taking one:

```ts
const nightShifts = facts.isNight ? tally.nightShifts * weights.nightShifts : 0;
```

This balances night load among the people who can actually receive a night
shift, without distorting the total-shift fairness that matters more.

After the change, the same input gives `7 / 6 / 6 / 6 / 6` — optimal for 31
days across 5 people — with night load even at 6 each among the four.

## Consequences

- **With a single 24-hour block, quiet hours can only be balanced, not
  avoided.** This is a property of the shift model, not a bug in the scorer,
  and it is stated in `ASSUMPTIONS.md` rather than glossed over.
- Genuinely reducing 3 am pages needs a different shift model: split or
  follow-the-sun shifts, where a slot's local hour varies. `shiftsPerDay` is
  already configurable so the engine supports it; the UI and the product
  decision are listed under "Not done".
- See also [0005](0005-fairness-spread-scope.md), which fixes the same class of
  problem in the reporting layer.
