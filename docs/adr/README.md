# Architecture decision records

One file per decision that would be expensive to reverse or that a reviewer
would otherwise have to reconstruct from the code.

Each record states the context, the decision, and what it costs us. Where a
decision came from something measured rather than assumed, the measurement is
included — those are the ones worth reading.

`ASSUMPTIONS.md` at the repository root is the short version the brief asks for;
these are the long versions behind it.

| #                                               | Decision                                                         | Status   |
| ----------------------------------------------- | ---------------------------------------------------------------- | -------- |
| [0001](0001-shift-model.md)                     | One primary per day block, boundary in a reference timezone      | Accepted |
| [0002](0002-weekend-is-per-country.md)          | Weekend is decided per country, not globally                     | Accepted |
| [0003](0003-holiday-coverage-fallback.md)       | Holiday resolution when the API does not cover a country         | Accepted |
| [0004](0004-night-load-scoring.md)              | Night cost scores nights carried, not a per-night penalty        | Accepted |
| [0005](0005-fairness-spread-scope.md)           | A spread is measured only across members who can take that shift | Accepted |
| [0006](0006-greedy-over-solver.md)              | Deterministic greedy assignment rather than a constraint solver  | Accepted |
| [0007](0007-holiday-fallback-pass.md)           | Cover a slot on someone's holiday rather than leave it open      | Accepted |
| [0008](0008-precomputed-time-facts.md)          | Precompute timezone facts once per member and slot               | Accepted |
| [0009](0009-swap-applied-in-one-transaction.md) | An accepted swap is re-checked and applied in one transaction    | Accepted |
