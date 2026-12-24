'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardHeader, Field, InlineError } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { firstPlace, places, placeForViewer } from '@/lib/places';
import { viewerTimeZone } from '@/lib/format';
import { StandaloneScreen } from './standalone';

/**
 * First run. Nobody is on the team, and only a lead can add members, so the
 * person who gets here becomes the lead of the team they are starting. The
 * server allows this exactly once, while the team is empty.
 */
export function StartTeam({ name: accountName }: { name: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const [name, setName] = useState(accountName);
  const [place, setPlace] = useState(firstPlace.label);

  // The browser knows where they are; preselecting it saves the common case.
  useEffect(() => setPlace(placeForViewer(viewerTimeZone()).label), []);

  const selected = places.find((p) => p.label === place) ?? firstPlace;

  const start = useMutation(
    trpc.members.bootstrap.mutationOptions({
      onSuccess: () => void queryClient.invalidateQueries(),
    }),
  );

  return (
    <StandaloneScreen>
      <div className="mb-5">
        <p className="eyebrow">First run</p>
        <h1 className="mt-1.5 text-display leading-tight font-semibold tracking-[-0.02em] text-ink">
          Start your team
        </h1>
        <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-ink-muted">
          Nobody is on this team yet, so you become its lead. You can add everyone else, and
          generate the month, as soon as this is done.
        </p>
      </div>

      <Card>
        <CardHeader
          title="About you"
          description="Where you are based sets your weekend, your night hours and which public holidays apply to you."
        />
        <form
          className="space-y-4 px-4 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            start.mutate({
              name: name.trim(),
              countryCode: selected.country,
              timezone: selected.timezone,
            });
          }}
        >
          <Field label="Your name">
            {(field) => (
              <input
                {...field}
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
                autoFocus
              />
            )}
          </Field>

          <Field label="Based in" hint={`${selected.timezone} · ${selected.country}`}>
            {(field) => (
              <select
                {...field}
                className="input select"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
              >
                {places.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}
          </Field>

          {start.error ? <InlineError message={start.error.message} /> : null}

          <Button type="submit" variant="primary" block disabled={start.isPending}>
            {start.isPending ? 'Setting up' : 'Create the team'}
          </Button>
        </form>
      </Card>
    </StandaloneScreen>
  );
}
