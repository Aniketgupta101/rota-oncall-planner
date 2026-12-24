# Assumptions

Every decision the brief left open, with one line on why. Where a decision was
forced by something I measured rather than guessed, the measurement is named.

## Product decisions

- **Shift model: one primary on call per day block, day boundary in a configurable reference timezone (default UTC).** Simple to explain and to audit; follow-the-sun shifts are listed under "Not done" rather than half-built. `shiftsPerDay` is configurable (1–4) so the model can be split later without changing the engine.
- **Weekend is decided per country, not globally.** Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Yemen and Israel rest Friday–Saturday; **the UAE moved to Saturday–Sunday in January 2022**; everywhere else defaults to Saturday–Sunday. "The same people always get weekends" is only a meaningful complaint if weekend means _that member's_ weekend.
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

- **The night penalty scores nights already carried, not a flat charge per night shift.** With one 24-hour block at a UTC boundary, every member's local start hour is constant for the whole month: 05:30 Kolkata, 04:00 Dubai, 03:00 Riyadh, 01:00 Berlin, 19:00 New York. Four of five are therefore _permanently_ night and one never is. A flat per-night charge compounded and pushed work onto the one member it never applied to — measured 8/6/6/6/5 shifts. Scoring accumulated nights instead gives 7/6/6/6/6, which is optimal for 31 days across 5 people.
- **A fairness spread is measured only across members who can receive that kind of shift.** The New York member can never be given a night slot at a UTC boundary, so including them reported a permanent unfairness no rota could fix. The headline score for the seeded team fell from 13 to 4 once scoped correctly.
- **An accepted swap is re-checked inside the transaction that applies it, not trusted from the preview.** A rota can be regenerated, or another swap accepted, between asking and answering. `applySwap` re-reads the request, the status, the expiry and both shifts inside `db.transaction`, re-runs the engine against the rota _as it is now_, and recomputes each shift's weekend/night/holiday flags for its new owner. A test regenerates the month under an open request and asserts the acceptance is refused.
- **Only one open request may exist per shift, enforced by the database rather than by a check.** Two partial unique indexes (`status = 'requested'`) do it. A read-then-insert would let two concurrent requests both pass the check; the index refuses the second and the API returns a conflict. Verified live: the duplicate came back `One of these shifts already has a swap request waiting.`
- **The demo team has fixed member ids.** The generator breaks a score tie by member id, so random ids meant the same team and month could produce a _different_ rota in one database than another, and a reviewer comparing two runs would see a difference nothing explains. Members created through the API still get random ids.
- **Mobile signs in with a bearer token, not a cookie.** A phone has no cookie jar worth relying on across app restarts, so Better Auth's bearer plugin accepts the same session over `Authorization` and the token is kept in the device keystore rather than AsyncStorage, which is a readable file on a rooted device. Covered by its own tests, because every other test authenticates with a cookie and would have kept passing if bearer broke.
- **Swaps can be proposed, previewed, answered, and cancelled on both web and mobile.** Proposing on either client runs `swaps.preview` on the API to show the fairness spread change and any hard-rule violation before sending.
- **The local development database is anchored to the repo root, not the working directory.** `resolve('.data/rota')` is relative to the process's cwd, so `bun run db:seed` (which runs in `packages/db`) and the API (which runs in `apps/api`) silently used two different databases: the seeded team was present on the command line and absent in the running app. Found by signing in against a running server and getting `role: engineer, memberId: null` for the seeded lead. Now resolved from the module's own location.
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

## Database and local development

- **One Postgres schema, two drivers: PGlite locally, Neon in production.** PGlite is Postgres compiled to WebAssembly, so local development and the test suite run the _same_ SQL and the _same_ migrations as production, with no server to install and no Docker daemon to keep alive. Docker was not an option here: the daemon was not running on the development machine, and requiring it would make the README's "git clone to running" promise fragile.
- **Local data is file-backed** in `packages/db/.data`, so it survives an API restart, which the brief requires.
- **The database handle is closed explicitly.** PGlite holds a lock on its data directory; without a close the next process blocks on startup, which looks like a hang rather than a lock.
- **The driver is carried explicitly, not sniffed from the client.** Detecting it by looking for a `query` method appeared to work and silently routed PGlite to the Postgres migrator.

## A trade-off worth stating

Night-capable members end up with slightly **fewer total shifts** than members whose handover never lands at night — on the seeded team, 3–4 against 5. This is deliberate: a night shift costs more than a daytime one, so carrying nights earns a lighter overall load. Weekend load stays exactly even. If a team would rather equalise raw shift counts, lower `nightShifts` in `defaultWeights`.

## Hosting

- **API:** Railway (`https://rota-api-production-a36e3d07.up.railway.app`), deployed as a Docker container (`apps/api/Dockerfile`). Railway runs Bun natively in the container and exposes `/health` for health checks. Limits: Railway's Trial ($5 credit / 30 days) and ongoing Free plan ($5/month credit) sleep inactive containers after 5–10 minutes and wake on the next request; if credits exhaust in a billing cycle, services pause until reset.
- **Web:** Vercel (`https://rota-oncall-web.vercel.app`), configured via `apps/web/vercel.json`. `NEXT_PUBLIC_API_URL` is baked into the production build and points at the Railway API; a production build refuses to start without it, so a deployed app cannot silently fall back to localhost.
- **Database:** Neon free Postgres (provisioned via Vercel Marketplace). Limits: an idle compute suspends (scale-to-zero) and the first query afterwards wakes it (~1–2 seconds), and free tier caps monthly compute hours (~100 CU-hours) and storage.
- **Cross-site cookies & CORS:** Because web (`vercel.app`) and API (`up.railway.app`) sit on different origins in production, `NODE_ENV=production` switches Better Auth session cookies to `SameSite=None; Secure; HttpOnly`, and `WEB_ORIGIN` is restricted to `https://rota-oncall-web.vercel.app`.
- **Migrations & seed:** Migrations run automatically at API boot; the 8-member demo team (`seed.ts`) was seeded into Neon.
- **Deploying the API.** Railway is not connected to the repository; the service is deployed from the command line with `railway up` (Dockerfile `apps/api/Dockerfile`, health check `/health`). Pushing to GitHub redeploys the **web** automatically on Vercel but does **not** redeploy the API — run `railway up` from the repo root for that.
- **Rate limiting.** Better Auth throttles repeated sign-in attempts and answers `429`. Expect it when scripting against the API; it is not a failure of sign-in.
- **Test accounts:** **lead@rota.demo** (lead, Maya Fernandes) and **priya@rota.demo** (engineer, Priya Nair) — password **RotaDemo!2026** (or create an account for any seeded engineer email via `/sign-in` on the web to auto-link).
- **Mobile:** Built with Expo Router (`apps/mobile`). `apps/mobile/.env` and `apps/mobile/eas.json` point `EXPO_PUBLIC_API_URL` at `https://rota-api-production-a36e3d07.up.railway.app`. Sign in with **priya@rota.demo** / **RotaDemo!2026**.

## Not done

Each item below is a deliberate cut, with how I would do it.

- **Mobile APK / Expo Go link.** `apps/mobile/eas.json` (`preview` APK profile) and `apps/mobile/.env` are configured for the live Railway API; generating the downloadable APK (`eas build -p android --profile preview`) needs an Expo (`eas login`) session.
- **Follow-the-sun shifts.** `shiftsPerDay` is already configurable, so the engine supports splitting a day. What is missing is choosing _which_ member covers which local window, which means scoring on local hour rather than only penalising night. This is the real fix for 3 am pages.
- **Swap expiry sweep.** `expiresAt` is stored but nothing expires a stale request. A scheduled job, or a lazy check on read, would close them.
- **Secondary on-call, leave and unavailability, ICS export, notifications, audit log.** None started. Leave would slot in as another hard constraint beside holidays; ICS export is a pure function over stored shifts.
