'use client';

import { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthGate } from '@/components/auth-gate';
import { PageHeading } from '@/components/app-shell';
import { MonthPicker, useSelectedMonth } from '@/components/month-picker';
import { HolidayCoverageNotice } from '@/components/holiday-coverage-notice';
import { GeneratePanel } from './generate-panel';
import { ShiftRow } from './shift-row';
import { ReasonPanel, type SelectedShift } from './reason-panel';
import { Badge, Card, CardHeader, EmptyState, ErrorState, SkeletonRows } from '@/components/ui';
import { useTRPC } from '@/lib/trpc';
import { monthLabel, viewerTimeZone } from '@/lib/format';

export default function RotaPage() {
  return (
    <AuthGate>
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <Rota />
      </Suspense>
    </AuthGate>
  );
}

function Rota() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { year, month } = useSelectedMonth();
  const viewerZone = viewerTimeZone();
  const [selected, setSelected] = useState<SelectedShift | null>(null);

  const me = useQuery(trpc.me.queryOptions());
  const monthQuery = useQuery(trpc.rota.month.queryOptions({ year, month }));
  const coverage = useQuery(trpc.rota.holidayCoverage.queryOptions({ year, month }));

  const generate = useMutation(
    trpc.rota.generate.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries();
        setSelected(null);
      },
    }),
  );

  const isLead = me.data?.role === 'lead';
  const stored = monthQuery.data;
  const shifts = stored?.shifts ?? [];
  const openCount = shifts.filter((s) => s.memberId === null).length;

  return (
    <>
      <PageHeading
        title={`Rota — ${monthLabel(year, month)}`}
        description={`Times shown in your timezone (${viewerZone}) and in each member's own.`}
        action={<MonthPicker year={year} month={month} />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          {coverage.data ? <HolidayCoverageNotice coverage={coverage.data} /> : null}

          <Card>
            <CardHeader
              title="Shifts"
              description={
                stored
                  ? `${shifts.length} slots${openCount > 0 ? `, ${openCount} uncovered` : ', all covered'}`
                  : 'Not generated yet'
              }
              action={
                openCount > 0 ? <Badge tone="danger">{openCount} uncovered</Badge> : undefined
              }
            />

            {monthQuery.isPending ? (
              <SkeletonRows rows={8} />
            ) : monthQuery.isError ? (
              <ErrorState
                title="Could not load the rota"
                detail={monthQuery.error.message}
                onRetry={() => void monthQuery.refetch()}
              />
            ) : shifts.length === 0 ? (
              <EmptyState
                title={`Nothing scheduled for ${monthLabel(year, month)}`}
                description={
                  isLead
                    ? 'Set the coverage this month needs, then generate. Each shift will record why it went to that person.'
                    : 'Your lead has not generated this month yet.'
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {shifts.map((shift) => (
                  <ShiftRow
                    key={shift.id}
                    shift={shift}
                    viewerZone={viewerZone}
                    selected={selected?.id === shift.id}
                    onSelect={() => setSelected(shift as SelectedShift)}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {isLead ? (
            <GeneratePanel
              year={year}
              month={month}
              hasRota={Boolean(stored)}
              pending={generate.isPending}
              error={generate.error?.message ?? null}
              result={generate.data ?? null}
              onGenerate={(config) => generate.mutate(config)}
            />
          ) : null}

          <ReasonPanel shift={selected} viewerZone={viewerZone} />
        </div>
      </div>
    </>
  );
}
