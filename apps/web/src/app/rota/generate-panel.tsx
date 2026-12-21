'use client';

import { useState } from 'react';
import { Button, Card, CardHeader, Field } from '@/components/ui';

export type GenerateConfig = {
  year: number;
  month: number;
  referenceTimezone: string;
  shiftsPerDay: number;
  maxConsecutiveDays: number;
};

export type GenerateResult = {
  assignments: number;
  fairness: { openSlots: number; spreadScore: number };
};

const referenceZones = [
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'Europe/London' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai' },
  { value: 'America/New_York', label: 'America/New_York' },
];

export function GeneratePanel({
  year,
  month,
  hasRota,
  pending,
  error,
  result,
  onGenerate,
}: {
  year: number;
  month: number;
  hasRota: boolean;
  pending: boolean;
  error: string | null;
  result: GenerateResult | null;
  onGenerate: (config: GenerateConfig) => void;
}) {
  const [referenceTimezone, setReferenceTimezone] = useState('UTC');
  const [shiftsPerDay, setShiftsPerDay] = useState(1);
  const [maxConsecutiveDays, setMaxConsecutiveDays] = useState(2);

  return (
    <Card>
      <CardHeader
        title="Coverage"
        description={hasRota ? 'Regenerating replaces this month.' : 'Set what this month needs.'}
      />

      <div className="space-y-4 px-5 py-4">
        <Field
          label="Day boundary"
          hint="The zone whose midnight starts a shift day. This decides whose night the handover lands in."
        >
          <select
            className="input"
            value={referenceTimezone}
            onChange={(e) => setReferenceTimezone(e.target.value)}
          >
            {referenceZones.map((z) => (
              <option key={z.value} value={z.value}>
                {z.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Shifts per day" hint="One person covers each block.">
          <select
            className="input"
            value={shiftsPerDay}
            onChange={(e) => setShiftsPerDay(Number(e.target.value))}
          >
            <option value={1}>1 — one primary for 24 hours</option>
            <option value={2}>2 — twelve-hour blocks</option>
            <option value={3}>3 — eight-hour blocks</option>
            <option value={4}>4 — six-hour blocks</option>
          </select>
        </Field>

        <Field label="Most days in a row" hint="A hard limit. Nobody exceeds it.">
          <input
            className="input"
            type="number"
            min={1}
            max={31}
            value={maxConsecutiveDays}
            onChange={(e) => setMaxConsecutiveDays(Number(e.target.value))}
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-[6px] border border-[#eccbc9] bg-danger-soft px-3 py-2 text-[12px] text-danger"
          >
            {error}
          </p>
        ) : null}

        {result && !pending ? (
          <p className="rounded-[6px] border border-accent-line bg-accent-soft px-3 py-2 text-[12px] text-accent">
            Generated {result.assignments} shifts. Fairness spread {result.fairness.spreadScore}
            {result.fairness.openSlots > 0
              ? `, ${result.fairness.openSlots} uncovered`
              : ', every slot covered'}
            .
          </p>
        ) : null}

        <Button
          variant="primary"
          className="w-full"
          disabled={pending}
          onClick={() =>
            onGenerate({ year, month, referenceTimezone, shiftsPerDay, maxConsecutiveDays })
          }
        >
          {pending ? 'Generating…' : hasRota ? 'Regenerate month' : 'Generate month'}
        </Button>
      </div>
    </Card>
  );
}
