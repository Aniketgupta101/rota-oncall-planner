'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Card, CardHeader, Field } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';

/**
 * Country and timezone are offered together because picking a country alone is
 * not enough — the US and India both span choices a lead has to make
 * deliberately, and a wrong zone silently moves someone's shifts.
 */
const places = [
  { country: 'IN', timezone: 'Asia/Kolkata', label: 'India — Kolkata' },
  { country: 'AE', timezone: 'Asia/Dubai', label: 'United Arab Emirates — Dubai' },
  { country: 'SA', timezone: 'Asia/Riyadh', label: 'Saudi Arabia — Riyadh' },
  { country: 'QA', timezone: 'Asia/Qatar', label: 'Qatar — Doha' },
  { country: 'KW', timezone: 'Asia/Kuwait', label: 'Kuwait — Kuwait City' },
  { country: 'BH', timezone: 'Asia/Bahrain', label: 'Bahrain — Manama' },
  { country: 'OM', timezone: 'Asia/Muscat', label: 'Oman — Muscat' },
  { country: 'GB', timezone: 'Europe/London', label: 'United Kingdom — London' },
  { country: 'DE', timezone: 'Europe/Berlin', label: 'Germany — Berlin' },
  { country: 'NL', timezone: 'Europe/Amsterdam', label: 'Netherlands — Amsterdam' },
  { country: 'PL', timezone: 'Europe/Warsaw', label: 'Poland — Warsaw' },
  { country: 'US', timezone: 'America/New_York', label: 'United States — New York' },
  { country: 'US', timezone: 'America/Chicago', label: 'United States — Chicago' },
  { country: 'US', timezone: 'America/Denver', label: 'United States — Denver' },
  { country: 'US', timezone: 'America/Los_Angeles', label: 'United States — Los Angeles' },
];

export function MemberForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const trpc = useTRPC();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [place, setPlace] = useState(places[0]!.label);
  const [role, setRole] = useState<'lead' | 'engineer'>('engineer');

  const create = useMutation(trpc.members.create.mutationOptions({ onSuccess: onDone }));
  const selected = places.find((p) => p.label === place) ?? places[0]!;

  return (
    <Card>
      <CardHeader
        title="Add a team member"
        description="They join the rota immediately. They get access by signing up with this email address."
      />

      <form
        className="px-5 py-4"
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
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field label="Email" hint="They sign up with this address to see their shifts.">
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>

          <Field label="Based in" hint="Sets their weekend, night hours and public holidays.">
            <select className="input" value={place} onChange={(e) => setPlace(e.target.value)}>
              {places.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Role" hint="Only a lead can manage the team and generate rotas.">
            <select
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value as 'lead' | 'engineer')}
            >
              <option value="engineer">Engineer</option>
              <option value="lead">Lead</option>
            </select>
          </Field>
        </div>

        {create.error ? (
          <p
            role="alert"
            className="mt-4 rounded-[6px] border border-[#eccbc9] bg-danger-soft px-3 py-2 text-[13px] text-danger"
          >
            {create.error.message}
          </p>
        ) : null}

        <div className="mt-5 flex items-center gap-2">
          <Button type="submit" variant="primary" disabled={create.isPending}>
            {create.isPending ? 'Adding…' : 'Add member'}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <p className="ml-auto text-[12px] text-ink-faint">
            {selected.timezone} · {selected.country}
          </p>
        </div>
      </form>
    </Card>
  );
}
