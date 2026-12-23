'use client';

import { useState } from 'react';
import { Button, Card, CardHeader, Field, InlineError } from '@/components/ui';
import { formatApiError } from '@/lib/format';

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

      <div className="space-y-4 px-4 py-4">
        <Field
          label="Day boundary"
          hint="The zone whose midnight starts a shift day. This decides whose night the handover lands in."
        >
          {(field) => (
            <select
              {...field}
              className="input select"
              value={referenceTimezone}
              onChange={(e) => setReferenceTimezone(e.target.value)}
            >
              {referenceZones.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Shifts per day" hint="One person covers each block.">
          {(field) => (
            <select
              {...field}
              className="input select"
              value={shiftsPerDay}
              onChange={(e) => setShiftsPerDay(Number(e.target.value))}
            >
              <option value={1}>1 per day, 24 hours each</option>
              <option value={2}>2 per day, 12 hours each</option>
              <option value={3}>3 per day, 8 hours each</option>
              <option value={4}>4 per day, 6 hours each</option>
            </select>
          )}
        </Field>

        <Field label="Most days in a row" hint="A hard limit. Nobody exceeds it.">
          {(field) => (
            <input
              {...field}
              className="input"
              type="number"
              min={1}
              max={31}
              value={maxConsecutiveDays}
              onChange={(e) => setMaxConsecutiveDays(Number(e.target.value))}
            />
          )}
        </Field>

        {error ? <InlineError message={formatApiError(error)} /> : null}

        {result && !pending ? (
          <p className="rounded-[var(--radius-sm)] border border-accent-line bg-accent-weak px-3 py-2 text-xs text-accent">
            Generated {result.assignments} shifts. Fairness spread {result.fairness.spreadScore}
            {result.fairness.openSlots > 0
              ? `, ${result.fairness.openSlots} uncovered`
              : ', every slot covered'}
            .
          </p>
        ) : null}

        <Button
          variant="primary"
          block
          disabled={pending}
          onClick={() =>
            onGenerate({ year, month, referenceTimezone, shiftsPerDay, maxConsecutiveDays })
          }
        >
          {pending ? 'Generating' : hasRota ? 'Regenerate month' : 'Generate month'}
        </Button>
      </div>
    </Card>
  );
}
