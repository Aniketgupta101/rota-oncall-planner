# 0003 — Holiday resolution when the API does not cover a country

Status: Accepted · 2026-12-21

## Context

The brief requires that the rota respect each member's local public holidays,
fetched from an external API, and suggests Nager.Date. It also says the team
sits in "India, the Gulf, Europe and the US", and adds:

> If your chosen API does not cover a member's country, handle it in a way you
> can defend and note it in `ASSUMPTIONS.md`.

That line turns out to be the point. Checked against
`https://date.nager.at/api/v3/AvailableCountries` on 2026-12-21:

- 204 countries are listed.
- **India, the UAE, Saudi Arabia, Qatar, Kuwait and Oman are not among them.**
- Bahrain is. Germany, the UK and the US are.

So the suggested API does not cover two of the four regions the brief names. A
naive implementation calls Nager, gets an empty list for half the team, and
silently schedules people through Diwali and Eid.

## Decision

Resolve holidays per country through a chain, and **report which link answered**.

1. Ask Nager which countries it supports, then fetch for the supported ones.
   Keep only `global: true` public holidays — Nager also returns regional ones,
   and a Bavarian holiday is not a holiday in Berlin.
2. For an unsupported country, or when the fetch fails, use a built-in list of
   **fixed-date national holidays**.
3. Merge any dates the lead has entered by hand on top.
4. Return a per-country `source` of `nager` / `builtin` / `manual` / `none`
   with a readable note, so the web app can flag what still needs attention.

A fetch failure falls back rather than failing generation: a lead pressing
Generate should get a rota with a warning, not an error page.

## The part we deliberately did not do

The built-in list contains **no Eid al-Fitr, Eid al-Adha, Ramadan or Islamic
New Year dates.** Those follow the lunar calendar and are confirmed by local
moon sighting only weeks ahead; published dates a year out are estimates that
routinely move by a day.

Putting an estimate into this tool would be worse than the gap it fills,
because the entire value of the product is being right about dates. A rota that
is confidently wrong about Eid is more dangerous than one that says "I don't
know about Eid, please check".

So the gap is surfaced instead: countries needing lunar dates carry a note, and
the lead enters the real dates for the month being planned.

## Consequences

- No API key and no paid service, which keeps the brief's "do not spend money".
- The lead has real work to do for Gulf months. This is honest rather than
  convenient, and the UI has to make that work obvious.
- A country we have never seen returns `source: 'none'` and its members are
  treated as available every day — stated explicitly rather than hidden.
- If the product ever needs real lunar dates, the fix is a second provider
  behind the same interface, not a bigger hard-coded table.
