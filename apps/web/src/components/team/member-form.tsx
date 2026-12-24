'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Card, CardHeader, Field, InlineError } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { firstPlace, places } from '@/lib/places';

export function MemberForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const trpc = useTRPC();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [place, setPlace] = useState(firstPlace.label);
  const [role, setRole] = useState<'lead' | 'engineer'>('engineer');

  const create = useMutation(trpc.members.create.mutationOptions({ onSuccess: onDone }));
  const selected = places.find((p) => p.label === place) ?? firstPlace;

  return (
    <Card>
      <CardHeader
        title="Add a team member"
        description="They join the rota immediately. They get access by signing up with this email address."
      />

      <form
        className="px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({
            name,
            email,
            countryCode: selected.country,
            timezone: selected.timezone,
            role,
          });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            {(field) => (
              <input
                {...field}
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            )}
          </Field>

          <Field label="Email" hint="They sign up with this address to see their shifts.">
            {(field) => (
              <input
                {...field}
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            )}
          </Field>

          <Field label="Based in" hint="Sets their weekend, night hours and public holidays.">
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

          <Field label="Role" hint="Only a lead can manage the team and generate rotas.">
            {(field) => (
              <select
                {...field}
                className="input select"
                value={role}
                onChange={(e) => setRole(e.target.value as 'lead' | 'engineer')}
              >
                <option value="engineer">Engineer</option>
                <option value="lead">Lead</option>
              </select>
            )}
          </Field>
        </div>

        {create.error ? <InlineError message={create.error.message} className="mt-4" /> : null}

        <div className="mt-5 flex items-center gap-2">
          <Button type="submit" variant="primary" disabled={create.isPending}>
            {create.isPending ? 'Adding' : 'Add member'}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <p className="ml-auto text-xs text-ink-faint">
            {selected.timezone} · {selected.country}
          </p>
        </div>
      </form>
    </Card>
  );
}
