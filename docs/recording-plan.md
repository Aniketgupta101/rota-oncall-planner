# The 15-minute recording

## What the brief asks for

> "15-minute unedited full-screen recording **of the start of work**."

Note what it is not. It is not a product demo and not a feature tour. The
reviewer wants to watch someone begin: open the brief, decide what to build
first, and make the first real decisions out loud. An edited highlight reel of
a finished app answers a different question than the one being asked.

## What this file is

A shot plan for that take, with the narration points and the exact commands,
so the recording can be made in one unedited pass without stalling. **It is not
the recording itself** — that has to be captured on the machine that runs the
code, with a real voice.

## Before pressing record

1. Close anything that should not be on screen: mail, chat, other repos, any
   window showing a token or a password manager.
2. Have open, and nothing else: a terminal at the repo root, an editor, a
   browser, and the brief PDF.
3. Start from a clean checkout so the recording is honest about the state:

   ```bash
   git clone https://github.com/Aniketgupta101/rota-oncall-planner rota-demo
   cd rota-demo
   bun install
   ```

4. Say one honest sentence at the top: that the work is already written, and
   this take walks through the brief, the decisions and the code as they stand.
   A reviewer who sees a finished repo in a "start of work" recording will
   wonder; saying it costs nothing and settles it.

## The take — 15 minutes

| Time        | On screen                                      | What to say                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–1:00   | The brief PDF                                  | The honest framing sentence. Then the three constraints that drive everything: fixed stack, rota logic in the API only, one repo.                                                                             |
| 1:00–3:00   | The brief, "India, the Gulf, Europe, the US"   | The part worth catching early: Nager.Date is suggested, and it does not cover India, the UAE, Saudi Arabia, Qatar, Kuwait or Oman. Two of the four named regions are uncovered by the API the brief suggests. |
| 3:00–4:00   | Terminal: `curl` Nager's country list          | Show it rather than claim it (command below). 204 countries, and those six absent.                                                                                                                            |
| 4:00–5:30   | `ASSUMPTIONS.md`, holidays section             | The resolution chain — Nager, then a built-in fixed-date list, then the lead's manual entries — and why Eid is deliberately absent rather than guessed.                                                       |
| 5:30–7:00   | `packages/rota-engine/src/time/zones.ts`       | Weekend is per country. The UAE moved to Saturday–Sunday in 2022 while Saudi and Qatar did not. "Weekends always go to the same people" only means something if weekend means _their_ weekend.                |
| 7:00–9:00   | `scheduling/scoring.ts`, then `ASSUMPTIONS.md` | The measured bug: a flat per-night penalty pushed work onto the one member who can never be on nights at a UTC boundary — 8/6/6/6/5 shifts. Scoring nights already carried gives 7/6/6/6/6.                   |
| 9:00–10:30  | `bun test`                                     | 108 tests, ~201k assertions, 12 invariants over 400 randomised teams and months. Mention the flake that was found by running the suite repeatedly, and what caused it.                                        |
| 10:30–12:30 | Browser: generate a month, open a shift        | Every shift carries its reason. Times in the viewer's zone and the assignee's. Badges carry words, not just colour.                                                                                           |
| 12:30–14:00 | Browser: the swap flow, two accounts           | Preview shows the fairness change before anyone is asked; nothing moves until the other engineer accepts.                                                                                                     |
| 14:00–15:00 | `ASSUMPTIONS.md`, "Not done"                   | What was cut and how it would be done: mobile, deployment, follow-the-sun, the expiry sweep. Close there.                                                                                                     |

## Commands to have ready

Paste these rather than typing them live; a typo in an unedited take costs a
minute of silence.

```bash
# The claim about Nager, shown live (4:00)
curl -s https://date.nager.at/api/v3/AvailableCountries \
  | python -c "import sys,json;c={x['countryCode'] for x in json.load(sys.stdin)};print('total',len(c));print({k:(k in c) for k in ['IN','AE','SA','QA','KW','OM','BH','DE','GB','US']})"

# The suite (9:00)
bun test

# Two terminals for the browser section (10:30)
bun run db:seed
bun run dev:api
bun run dev:web
```

`apps/api/.env` needs `BETTER_AUTH_SECRET` set before `dev:api` will start.
Generate one with `openssl rand -base64 32` **before** recording, so no secret
is generated or pasted on camera.

## Accounts for the browser sections

Seeded by `bun run db:seed`; each becomes a real account the first time you sign
up with that address, which links it to the seeded member.

| Who            | Email           | Role     | Password        |
| -------------- | --------------- | -------- | --------------- |
| Maya Fernandes | lead@rota.demo  | lead     | `RotaDemo!2026` |
| Priya Nair     | priya@rota.demo | engineer | `RotaDemo!2026` |
| Omar Haddad    | omar@rota.demo  | engineer | `RotaDemo!2026` |

Use two browser profiles, or one normal and one private window, so both
engineers can be signed in at once for the swap section.

## Worth avoiding

- Do not stop and restart the capture. The brief says unedited, and a visible
  cut is worse than a stumble.
- Do not read this file aloud on camera. Know the beats and talk.
- If something breaks, debug it on camera. That is the most useful thing a
  reviewer can see, and it is the point of an unedited take.
