# Assumptions

Every decision the brief left open, with one line on why. Where a decision was
forced by something I measured rather than guessed, the measurement is named.

## Product decisions

- **Shift model: one primary on call per day block, day boundary in a configurable reference timezone (default UTC).** Simple to explain and to audit; follow-the-sun shifts are listed under "Not done" rather than half-built. `shiftsPerDay` is configurable (1–4) so the model can be split later without changing the engine.
- **Weekend is decided per country, not globally.** Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Yemen and Israel rest Friday–Saturday; **the UAE moved to Saturday–Sunday in January 2022**; everywhere else defaults to Saturday–Sunday. "The same people always get weekends" is only a meaningful complaint if weekend means *that member's* weekend.
- **Weekend and holiday are judged by the member's own local date, not the team's.** A slot starting 23:00 UTC is already the next day in Asia/Kolkata, and getting this wrong silently shifts someone's day off.
- **Night shift = the shift starts between 00:00 and 05:59 in the member's own timezone.** This is the "paged at 3 am" complaint, made measurable.
- **Quiet hours are a weighted penalty, not a hard rule.** A hard rule would make slots unfillable in a small team; a penalty degrades gracefully and still pushes night work away from whoever has already carried it.
- **Unfillable slots are left open with a reason, never force-filled.** A rota that silently breaks its own rules is worse than one that admits a gap, because the lead cannot see the risk.
- **Fairness is a score, not a constraint.** Reported as a spread (max − min) over shifts, weekends and nights, combined into one `spreadScore` the lead can watch.
- **Swaps are one-for-one exchanges of two shifts.** Give-aways to a volunteer are under "Not done"; the atomic two-shift exchange is the simplest model that satisfies "a swap goes ahead only when the other engineer accepts".

## Holidays — the part the brief deliberately left as a trap

- **Nager.Date does not cover India, the UAE, Saudi Arabia, Qatar, Kuwait or Oman.** Verified against `https://date.nager.at/api/v3/AvailableCountries` on 2026-12-21: 204 countries, and those six are absent (Bahrain is present). The brief names "India, the Gulf, Europe and the US" and suggests Nager.Date, so two of its four regions are uncovered by its own suggestion.
- **Resolution order: Nager.Date → built-in fixed-date list → the lead's manual entries.** Each country reports which source was used (`nager` / `builtin` / `manual` / `none`) with a readable note, so the web UI flags what still needs topping up rather than implying full coverage.
- **The built-in fallback contains only fixed-date national holidays. Lunar holidays (Eid al-Fitr, Eid al-Adha, Islamic New Year) are deliberately omitted.** Their dates depend on local moon sighting and are confirmed only weeks ahead. Inventing them would put confidently wrong dates into a tool whose entire value is being right about dates. The gap is shown in the UI and the lead enters the real dates for the month being planned.
- **Only Nager's `global: true` holidays are used.** It also returns regional ones; a Bavarian holiday is not a holiday in Berlin, and a member carries a country, not a state.
- **A holiday API failure falls back instead of failing generation.** A lead pressing Generate should get a rota with a warning, not an error page.
- **A country with no data at all is reported as `none` and its members are treated as available every day** — stated explicitly rather than hidden, so nobody assumes they were checked.

## Engineering decisions I had to measure, not assume

- **The night penalty scores nights already carried, not a flat charge per night shift.** With one 24-hour block at a UTC boundary, every member's local start hour is constant for the whole month: 05:30 Kolkata, 04:00 Dubai, 03:00 Riyadh, 01:00 Berlin, 19:00 New York. Four of five are therefore *permanently* night and one never is. A flat per-night charge compounded and pushed work onto the one member it never applied to — measured 8/6/6/6/5 shifts. Scoring accumulated nights instead gives 7/6/6/6/6, which is optimal for 31 days across 5 people.
- **A fairness spread is measured only across members who can receive that kind of shift.** The New York member can never be given a night slot at a UTC boundary, so including them reported a permanent unfairness no rota could fix. The headline score for the seeded team fell from 13 to 4 once scoped correctly.
- **Consequence worth stating plainly: with a single 24-hour block, quiet hours can only be balanced, not avoided.** Genuinely avoiding 3 am pages needs split or follow-the-sun shifts, which is under "Not done" with a plan.
- **Generation is deterministic.** Same input always yields the same rota; ties break on member id. Verified across 400 randomised teams and months.

## Technical decisions

- **Auth: Better Auth, self-hosted inside the Hono API.** No fourth vendor and no external free tier that can lapse inside the 14-day window the brief requires; it has a Drizzle adapter and an Expo plugin that stores tokens in SecureStore.
- **Database: Neon Postgres with Drizzle.** Data must survive an API restart, and Render's free tier has an ephemeral disk, so a local SQLite file would not.
- **Time library: Luxon.** IANA zone and DST handling is the core correctness risk; offsets are never stored, only zone names.
- **tRPC mounted on Hono via `@hono/trpc-server`.** The maintained adapter; its peer range covers Hono 5 and tRPC 11.
- **Validation with Zod at every boundary**, including the external holiday API response, which is parsed rather than trusted.

## Security

- Tokens are verified on every API call; the role is read from the database, never from a client-sent field.
- `publicProcedure` / `authedProcedure` / `leadProcedure` are separated at the router level, so an engineer cannot reach lead-only operations.
- Mobile tokens live in Expo SecureStore, never AsyncStorage.
- CORS is restricted to an explicit allow-list from `WEB_ORIGIN`.
- Secrets exist only as host environment variables; `.env.example` lists names with empty values.

## Hosting

_To be filled in at deployment (Phase 3.5 / 8)._

- API: Render. Limits: free tier sleeps after inactivity; first request after sleep takes roughly 30 seconds.
- Web: Vercel.
- Database: Neon. Limits: free tier suspends an idle database; first query wakes it.
- Mobile: Expo link / APK pointing at the hosted API.
- Test account: _to be added with the seed._

## Not done

_To be completed before submission — each item needs a specific plan, not an apology._
