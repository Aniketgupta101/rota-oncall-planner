# 0002 — Weekend is decided per country, not globally

Status: Accepted · 2026-12-21

## Context

The brief's first named complaint is "the same people end up with weekends",
for a team spanning India, the Gulf, Europe and the US. Treating Saturday and
Sunday as the weekend for everyone would make that metric wrong for the Gulf
members, and the unfairness it is meant to detect would be invisible.

The Gulf is also not uniform, which is easy to get wrong:

| Countries                                         | Weekend                                    |
| ------------------------------------------------- | ------------------------------------------ |
| Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Yemen | Friday–Saturday                            |
| **United Arab Emirates**                          | **Saturday–Sunday** (changed January 2022) |
| Israel                                            | Friday–Saturday                            |
| Everywhere else (default)                         | Saturday–Sunday                            |

## Decision

Weekend days are looked up per country code and evaluated against the member's
**own local date**, not the team's. A slot starting 23:00 UTC on a Friday is
already Saturday in Asia/Kolkata, and counting it as a weekday would
systematically under-report weekend load for that member.

## Consequences

- Weekend fairness means "that member's weekend", which is the only reading
  that makes the brief's complaint measurable.
- The table is a small amount of world knowledge held in code. It is in one
  file, `time/zones.ts`, and covered by tests naming the specific countries.
- Countries not listed default to Saturday–Sunday. Adding one is a single line.
