'use client';

import { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGate } from '@/components/auth-gate';
import { PageHeading } from '@/components/app-shell';
import { useSelectedMonth } from '@/components/month-picker';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  SkeletonRows,
} from '@/components/ui';
import { useTRPC } from '@/lib/trpc';

const sourceLabels: Record<string, { tone: 'accent' | 'holiday' | 'danger'; label: string }> = {
  nager: { tone: 'accent', label: 'From the holiday API' },
  builtin: { tone: 'holiday', label: 'Built-in fallback' },
  manual: { tone: 'holiday', label: 'Fallback plus your dates' },
  none: { tone: 'danger', label: 'No data at all' },
};

export default function HolidaysPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={5} />}>
        <Holidays />
      </Suspense>
    </AuthGate>
  );
}

function Holidays() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { year, month } = useSelectedMonth();

  const me = useQuery(trpc.me.queryOptions());
  const coverage = useQuery(trpc.rota.holidayCoverage.queryOptions({ year, month }));
  const manual = useQuery(trpc.rota.listManualHolidays.queryOptions());

  const isLead = me.data?.role === 'lead';
  const invalidate = () => void queryClient.invalidateQueries();

  const add = useMutation(trpc.rota.addManualHoliday.mutationOptions({ onSuccess: invalidate }));
  const remove = useMutation(
    trpc.rota.removeManualHoliday.mutationOptions({ onSuccess: invalidate }),
  );

  const [countryCode, setCountryCode] = useState('IN');
  const [date, setDate] = useState('');
  const [name, setName] = useState('');

  return (
    <>
      <PageHeading
        title="Holidays"
        description="Where each country's holiday data comes from, and the dates you have added yourself."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Coverage by country"
              description={`For ${year}, across the countries your team is based in.`}
            />
            {coverage.isPending ? (
              <SkeletonRows rows={4} />
            ) : coverage.isError ? (
              <ErrorState
                title="Could not check holiday coverage"
                detail={coverage.error.message}
                onRetry={() => void coverage.refetch()}
              />
            ) : (coverage.data ?? []).length === 0 ? (
              <EmptyState
                title="No countries yet"
                description="Add team members and their countries will appear here."
              />
            ) : (
              <ul className="divide-y divide-line">
                {coverage.data!.map((c) => {
                  const meta = sourceLabels[c.source] ?? sourceLabels.none!;
                  return (
                    <li key={c.countryCode} className="flex items-start gap-3 px-5 py-3">
                      <span className="w-9 shrink-0 text-[13px] font-semibold text-ink">
                        {c.countryCode}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {c.note ? (
                          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                            {c.note}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[12px] text-ink-faint">
                            Public holidays confirmed by the API.
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Dates you have added"
              description="These are merged on top of whatever the API provides."
            />
            {manual.isPending ? (
              <SkeletonRows rows={3} />
            ) : (manual.data ?? []).length === 0 ? (
              <EmptyState
                title="No dates added"
                description="Lunar holidays such as Eid are not published reliably a year ahead, so they are not guessed. Add them here for the month you are planning."
              />
            ) : (
              <ul className="divide-y divide-line">
                {manual.data!.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-5 py-2.5">
                    <Badge tone="neutral">{h.countryCode}</Badge>
                    <span className="text-[13px] tabular text-ink">{h.date}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-ink-muted">
                      {h.name}
                    </span>
                    {isLead ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ id: h.id })}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {isLead ? (
          <Card className="h-fit">
            <CardHeader title="Add a date" description="Then regenerate the month." />
            <form
              className="space-y-4 px-5 py-4"
              onSubmit={(e) => {
                e.preventDefault();
                add.mutate({ countryCode, date, name });
                setDate('');
                setName('');
              }}
            >
              <Field label="Country" hint="Two-letter code, for example AE.">
                <input
                  className="input"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                  maxLength={2}
                  required
                />
              </Field>

              <Field label="Date">
                <input
                  className="input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </Field>

              <Field label="Name">
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Eid al-Fitr"
                  required
                />
              </Field>

              {add.error ? (
                <p
                  role="alert"
                  className="rounded-[2px] border-l-2 border-danger bg-surface px-3 py-2 text-[12px] text-danger"
                >
                  {add.error.message}
                </p>
              ) : null}

              <Button type="submit" variant="primary" className="w-full" disabled={add.isPending}>
                {add.isPending ? 'Adding' : 'Add holiday'}
              </Button>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
